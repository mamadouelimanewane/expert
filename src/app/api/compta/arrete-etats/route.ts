import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { calculerLiasseDossier } from "@/lib/ohada/liasse-serveur";
import { contenuCanonique, PIECES_DEPOT, texteArrete } from "@/lib/ohada/liasse-dossier";
import { empreinte, etatEffectif, nouveauJeton, VALIDITE_JOURS } from "@/lib/signature/regles";
import { emailConfigure, envoyerInvitation, urlPublique } from "@/lib/signature/serveur";

export const maxDuration = 60;

type Depot = { pieces?: Record<string, boolean>; reference?: string | null; deposeLe?: string | null };

async function etatCourant(clientId: string, exercice: number) {
  const l = await calculerLiasseDossier(clientId, exercice);
  if ("erreur" in l) return { erreur: l.erreur, statut: l.statut } as const;
  const empreinteEtats = empreinte(contenuCanonique(l.etats, l.identification));
  return { l, empreinteEtats };
}

// GET : état de l'arrêté (empreinte actuelle contre empreinte scellée), signatures, dossier de dépôt.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getUTCFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const [c, a] = await Promise.all([etatCourant(clientId, exercice), prisma.arreteEtats.findFirst({ where: { clientId, exercice } })]);
  const demande = a?.demandeSignatureId ? await prisma.demandeSignature.findFirst({ where: { id: a.demandeSignatureId }, select: { statut: true, expireAt: true, signataireNom: true, signataireEmail: true, signeeAt: true, motifRefus: true, token: true } }) : null;
  return NextResponse.json({
    exercice,
    empreinteActuelle: "erreur" in c ? null : c.empreinteEtats,
    erreurEtats: "erreur" in c ? c.erreur : null,
    concordanceOk: "erreur" in c ? false : c.l.concordance.every((x) => x.ok),
    arrete: a ? { ...a, modifieDepuis: !("erreur" in c) && a.empreinteEtats !== c.empreinteEtats } : null,
    dirigeant: demande ? { etat: etatEffectif(demande), nom: demande.signataireNom, email: demande.signataireEmail, signeeAt: demande.signeeAt, motifRefus: demande.motifRefus, lien: demande.statut === "ENVOYEE" ? urlPublique(`/externe/signer/${demande.token}`) : null } : null,
    piecesDepot: PIECES_DEPOT,
    emailConfigure: emailConfigure(),
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("arreter"), clientId: zId, exercice: z.number().int(), qualite: z.string().trim().min(3).max(120) }),
  z.object({ action: z.literal("dirigeant"), clientId: zId, exercice: z.number().int(), nom: z.string().trim().min(3).max(120), email: z.string().trim().email().max(200) }),
  z.object({ action: z.literal("depot"), clientId: zId, exercice: z.number().int(), pieces: z.record(z.string(), z.boolean()), reference: z.string().trim().max(120).nullable().optional(), deposeLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() }),
  z.object({ action: z.literal("rouvrir"), clientId: zId, exercice: z.number().int() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const a = await prisma.arreteEtats.findFirst({ where: { clientId: b.clientId, exercice: b.exercice } });

  if (b.action === "depot") {
    if (!a?.expertSigneLe) return NextResponse.json({ error: "Arrêtez d'abord les états." }, { status: 409 });
    const depot: Depot = { pieces: b.pieces, reference: b.reference ?? null, deposeLe: b.deposeLe ?? null };
    await prisma.arreteEtats.update({ where: { id: a.id }, data: { depot } });
    return NextResponse.json({ ok: true });
  }
  if (session.role !== "EXPERT" && session.role !== "ADMIN") return NextResponse.json({ error: "L'arrêté et les signatures relèvent de l'expert ou de l'administrateur." }, { status: 403 });

  if (b.action === "rouvrir") {
    if (!a) return NextResponse.json({ error: "Aucun arrêté pour cet exercice." }, { status: 404 });
    if (a.demandeSignatureId) await prisma.demandeSignature.updateMany({ where: { id: a.demandeSignatureId, statut: "ENVOYEE" }, data: { statut: "ANNULEE" } });
    await prisma.arreteEtats.delete({ where: { id: a.id } });
    return NextResponse.json({ ok: true });
  }

  const c = await etatCourant(b.clientId, b.exercice);
  if ("erreur" in c) return NextResponse.json({ error: c.erreur }, { status: c.statut });

  if (b.action === "arreter") {
    if (!c.l.concordance.every((x) => x.ok)) return NextResponse.json({ error: "La concordance balance, états et liasse n'est pas conforme : corrigez avant d'arrêter les comptes." }, { status: 409 });
    if (a?.expertSigneLe && a.empreinteEtats === c.empreinteEtats) return NextResponse.json({ error: "Les états sont déjà arrêtés." }, { status: 409 });
    if (a && a.empreinteEtats !== c.empreinteEtats) return NextResponse.json({ error: "Les états ont changé depuis l'arrêté : rouvrez l'arrêté avant de signer à nouveau." }, { status: 409 });
    const u = await prisma.user.findFirst({ where: { id: session.id }, select: { firstName: true, lastName: true, email: true } });
    const data = { cabinetId: session.cabinetId, clientId: b.clientId, exercice: b.exercice, empreinteEtats: c.empreinteEtats, texte: texteArrete(c.l.liasse, c.empreinteEtats, c.l.identification), expertId: session.id, expertNom: [u?.firstName, u?.lastName].filter(Boolean).join(" ") || u?.email || session.email, expertQualite: b.qualite, expertSigneLe: new Date() };
    if (a) await prisma.arreteEtats.update({ where: { id: a.id }, data }); else await prisma.arreteEtats.create({ data });
    return NextResponse.json({ ok: true, empreinte: c.empreinteEtats });
  }

  // Signature du dirigeant : demande de signature électronique (lien personnel et code de vérification par e-mail).
  if (!a?.expertSigneLe) return NextResponse.json({ error: "L'expert arrête d'abord les états." }, { status: 409 });
  if (a.empreinteEtats !== c.empreinteEtats) return NextResponse.json({ error: "Les états ont changé depuis l'arrêté : rouvrez l'arrêté." }, { status: 409 });
  if (!emailConfigure()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (SMTP) : le code de vérification ne pourrait pas être envoyé au dirigeant." }, { status: 503 });
  if (a.demandeSignatureId) {
    const ex = await prisma.demandeSignature.findFirst({ where: { id: a.demandeSignatureId }, select: { statut: true, expireAt: true } });
    if (ex && ["ENVOYEE", "SIGNEE"].includes(etatEffectif(ex))) return NextResponse.json({ error: etatEffectif(ex) === "SIGNEE" ? "Le dirigeant a déjà signé." : "Une demande est déjà en attente de signature." }, { status: 409 });
  }
  const token = nouveauJeton();
  const expireAt = new Date(Date.now() + VALIDITE_JOURS * 86_400_000);
  const titre = `Arrêté des états financiers ${b.exercice} — ${c.l.identification.raisonSociale}`;
  const demande = await prisma.demandeSignature.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, documentId: null, texte: a.texte, titre, objet: "LIASSE", empreinteDocument: empreinte(a.texte), signataireNom: b.nom, signataireEmail: b.email.toLowerCase(), token, expireAt, creeParId: session.id } });
  await prisma.arreteEtats.update({ where: { id: a.id }, data: { demandeSignatureId: demande.id } });
  const cabinet = session.cabinetId ? await prisma.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, raisonSociale: true } }) : null;
  try {
    await envoyerInvitation({ email: demande.signataireEmail, nom: b.nom, titre, cabinet: cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet", token, expireAt });
  } catch {
    return NextResponse.json({ ok: true, lien: urlPublique(`/externe/signer/${token}`), avertissement: "Demande créée, mais l'e-mail n'est pas parti : transmettez le lien vous-même." }, { status: 201 });
  }
  return NextResponse.json({ ok: true, lien: urlPublique(`/externe/signer/${token}`) }, { status: 201 });
}
