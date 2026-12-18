import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody } from "@/lib/validation";
import { AuditService } from "@/lib/audit";
import { OBJETS, VALIDITE_JOURS, empreinte, etatEffectif, nouveauJeton, preuveIntacte, type Preuve } from "@/lib/signature/regles";
import { contenuSigne, emailConfigure, envoyerInvitation, urlPublique } from "@/lib/signature/serveur";

// Demandes de signature électronique : liste, création (envoi du lien par
// e-mail), relance et annulation. La signature elle-même se fait sur la page
// publique du signataire, après vérification d'un code envoyé par e-mail.

const id = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const demandes = await prisma.demandeSignature.findMany({
    where: { cabinetId: session.cabinetId },
    orderBy: { createdAt: "desc" },
    take: 300,
    select: { id: true, titre: true, objet: true, clientId: true, documentId: true, signataireNom: true, signataireEmail: true, statut: true, expireAt: true, ouverteAt: true, signeeAt: true, motifRefus: true, preuve: true, token: true, createdAt: true },
  });
  const clients = await prisma.client.findMany({ where: { cabinetId: session.cabinetId, id: { in: [...new Set(demandes.map((d) => d.clientId).filter((x): x is string => !!x))] } }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  const noms = new Map(clients.map((c) => [c.id, c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ")]));
  return NextResponse.json({
    emailConfigure: emailConfigure(),
    demandes: demandes.map(({ token, preuve, ...d }) => ({
      ...d,
      etat: etatEffectif(d),
      client: d.clientId ? noms.get(d.clientId) ?? null : null,
      lien: d.statut === "ENVOYEE" ? urlPublique(`/externe/signer/${token}`) : null,
      preuve: preuve ? { ...(preuve as Preuve), intacte: preuveIntacte(preuve as Preuve) } : null,
    })),
  });
}

const creation = z.object({
  titre: z.string().trim().min(3).max(200),
  objet: z.enum(Object.keys(OBJETS) as [keyof typeof OBJETS, ...(keyof typeof OBJETS)[]]).default("AUTRE"),
  clientId: id.optional(),
  documentId: id.optional(),
  texte: z.string().trim().max(20000).optional(),
  signataireNom: z.string().trim().min(3).max(120),
  signataireEmail: z.string().trim().email().max(200),
  signataireTelephone: z.string().trim().max(30).optional(),
  validiteJours: z.number().int().min(1).max(90).optional(),
});

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, creation);
  if (invalid) return invalid;
  if (!data.documentId && !data.texte) return NextResponse.json({ error: "Choisissez un document ou saisissez le texte à signer." }, { status: 400 });
  if (!emailConfigure()) {
    return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) : le code de vérification ne pourrait pas être envoyé au signataire." }, { status: 503 });
  }
  if (data.clientId && !(await prisma.client.findFirst({ where: { id: data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) {
    return NextResponse.json({ error: "Dossier client introuvable." }, { status: 404 });
  }
  if (data.documentId) {
    const doc = await prisma.document.findFirst({ where: { id: data.documentId, cabinetId: session.cabinetId }, select: { id: true } });
    if (!doc) return NextResponse.json({ error: "Document introuvable dans ce cabinet." }, { status: 404 });
  }
  const contenu = await contenuSigne({ documentId: data.documentId ?? null, texte: data.documentId ? null : data.texte ?? null, cabinetId: session.cabinetId });
  if (!contenu) return NextResponse.json({ error: "Le fichier du document est introuvable dans le stockage." }, { status: 409 });

  const token = nouveauJeton();
  const expireAt = new Date(Date.now() + (data.validiteJours ?? VALIDITE_JOURS) * 86_400_000);
  const cabinet = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { nom: true, raisonSociale: true } });
  const demande = await prisma.demandeSignature.create({
    data: {
      cabinetId: session.cabinetId, clientId: data.clientId ?? null, documentId: data.documentId ?? null,
      texte: data.documentId ? null : data.texte ?? null, titre: data.titre, objet: data.objet,
      empreinteDocument: empreinte(contenu.contenu), signataireNom: data.signataireNom, signataireEmail: data.signataireEmail.toLowerCase(),
      signataireTelephone: data.signataireTelephone ?? null, token, expireAt, creeParId: session.id,
    },
  });
  try {
    await envoyerInvitation({ email: demande.signataireEmail, nom: demande.signataireNom, titre: demande.titre, cabinet: cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet", token, expireAt });
  } catch (e) {
    console.error("Signature — invitation:", e);
    return NextResponse.json({ id: demande.id, lien: urlPublique(`/externe/signer/${token}`), avertissement: "Demande créée, mais l'e-mail d'invitation n'est pas parti : transmettez le lien vous-même." }, { status: 201 });
  }
  await AuditService.log({ action: "SIGNATURE_REQUEST", entity: "DOCUMENT", entityId: demande.documentId ?? demande.id, details: `Demande de signature « ${demande.titre} » envoyée à ${demande.signataireEmail}` });
  return NextResponse.json({ id: demande.id, lien: urlPublique(`/externe/signer/${token}`) }, { status: 201 });
}

const action = z.object({ id, action: z.enum(["annuler", "relancer"]) });

export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, action);
  if (invalid) return invalid;
  const d = await prisma.demandeSignature.findFirst({ where: { id: data.id, cabinetId: session.cabinetId } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (etatEffectif(d) !== "ENVOYEE") return NextResponse.json({ error: "Cette demande n'est plus en attente de signature." }, { status: 409 });
  if (data.action === "annuler") {
    await prisma.demandeSignature.update({ where: { id: d.id }, data: { statut: "ANNULEE", codeHash: null } });
    return NextResponse.json({ ok: true });
  }
  const cabinet = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { nom: true, raisonSociale: true } });
  try {
    await envoyerInvitation({ email: d.signataireEmail, nom: d.signataireNom, titre: d.titre, cabinet: cabinet?.raisonSociale || cabinet?.nom || "Votre cabinet", token: d.token, expireAt: d.expireAt });
  } catch {
    return NextResponse.json({ error: "Relance impossible : l'e-mail n'est pas parti." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
