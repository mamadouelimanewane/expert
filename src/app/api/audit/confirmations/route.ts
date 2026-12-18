import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody, normaliserDateISO } from "@/lib/validation";
import { isEmailSendConfigured } from "@/lib/email-send";
import { nouveauJeton } from "@/lib/signature/regles";
import { soldeCompte, TYPES_CONFIRMATION, type TypeConfirmation } from "@/lib/audit/confirmations";
import { envoyerDemandeConfirmation } from "@/lib/audit/confirmations-serveur";

// Circularisation électronique : création, envoi, relance, annulation et suivi
// des demandes de confirmation adressées aux banques, clients, fournisseurs et
// avocats de l'entité auditée.

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  const where = { cabinetId: session.cabinetId, ...(clientId && objectId.safeParse(clientId).success ? { clientId } : {}) };
  const demandes = await prisma.demandeConfirmation.findMany({ where, orderBy: { createdAt: "desc" }, take: 500, omit: { token: true } });
  return NextResponse.json({ emailConfigure: isEmailSendConfigured(), demandes });
}

const creation = z.object({
  clientId: objectId,
  dateArrete: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  envoyer: z.boolean().default(false),
  message: z.string().trim().max(2000).optional(),
  tiers: z.array(z.object({
    type: z.enum(Object.keys(TYPES_CONFIRMATION) as [TypeConfirmation, ...TypeConfirmation[]]),
    tiersNom: z.string().trim().min(2).max(150),
    tiersEmail: z.string().trim().email().max(200),
    compte: z.string().trim().regex(/^\d{2,10}$/).optional(),
    soldeAttendu: z.number().finite().nullable().optional(),
  })).min(1).max(100),
});

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, creation);
  if (invalid) return invalid;
  const client = await prisma.client.findFirst({ where: { id: data.clientId, cabinetId: session.cabinetId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  if (data.envoyer && !isEmailSendConfigured()) return NextResponse.json({ error: "L'envoi d'e-mails n'est pas configuré (SMTP) : enregistrez sans envoyer." }, { status: 503 });

  // Solde attendu tiré des écritures quand le compte est donné sans montant.
  const avecCompte = data.tiers.some((t) => t.compte && t.soldeAttendu == null);
  const lignes = avecCompte ? (await prisma.tpeJournal.findMany({
    where: { cabinetId: session.cabinetId, clientId: data.clientId, status: { not: "REJECTED" } },
    select: { date: true, montant: true, debitCompte: true, creditCompte: true }, take: 50_000,
  })).map((l) => ({ ...l, date: normaliserDateISO(l.date) ?? "" })).filter((l) => l.date) : [];

  let envoyees = 0;
  const erreurs: string[] = [];
  for (const t of data.tiers) {
    const solde = t.soldeAttendu ?? (t.compte ? soldeCompte(lignes, t.compte, data.dateArrete) : null);
    // Pour un fournisseur, une banque créditrice ou un passif, on présente le solde en valeur absolue.
    const d = await prisma.demandeConfirmation.create({
      data: {
        cabinetId: session.cabinetId, clientId: data.clientId, type: t.type, tiersNom: t.tiersNom, tiersEmail: t.tiersEmail.toLowerCase(),
        compte: t.compte ?? null, soldeAttendu: solde == null ? null : Math.abs(solde), dateArrete: new Date(`${data.dateArrete}T12:00:00Z`),
        message: data.message ?? null, token: nouveauJeton(), creeParId: session.id,
      },
    });
    if (data.envoyer) {
      try {
        await envoyerDemandeConfirmation(d);
        await prisma.demandeConfirmation.update({ where: { id: d.id }, data: { statut: "ENVOYEE", envoyeeAt: new Date() } });
        envoyees++;
      } catch { erreurs.push(t.tiersNom); }
    }
  }
  return NextResponse.json({ creees: data.tiers.length, envoyees, erreurs }, { status: 201 });
}

const action = z.object({ id: objectId, action: z.enum(["envoyer", "relancer", "annuler"]) });

export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, action);
  if (invalid) return invalid;
  const d = await prisma.demandeConfirmation.findFirst({ where: { id: data.id, cabinetId: session.cabinetId } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (data.action === "annuler") {
    if (!["A_ENVOYER", "ENVOYEE"].includes(d.statut)) return NextResponse.json({ error: "Une réponse a déjà été reçue." }, { status: 409 });
    await prisma.demandeConfirmation.update({ where: { id: d.id }, data: { statut: "ANNULEE" } });
    return NextResponse.json({ ok: true });
  }
  const attendu = data.action === "envoyer" ? "A_ENVOYER" : "ENVOYEE";
  if (d.statut !== attendu) return NextResponse.json({ error: data.action === "envoyer" ? "Demande déjà envoyée." : "Seule une demande envoyée sans réponse peut être relancée." }, { status: 409 });
  try { await envoyerDemandeConfirmation(d, data.action === "relancer"); } catch { return NextResponse.json({ error: "L'e-mail n'est pas parti (SMTP non configuré ou refusé)." }, { status: 502 }); }
  await prisma.demandeConfirmation.update({
    where: { id: d.id },
    data: data.action === "envoyer" ? { statut: "ENVOYEE", envoyeeAt: new Date() } : { relances: { increment: 1 }, derniereRelanceAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
