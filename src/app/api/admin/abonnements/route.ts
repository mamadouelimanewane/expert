import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { annulerPaiementAbonnement, enregistrerPaiementHorsLigne, verifierPaiement } from "@/lib/saas/abonnement-serveur";
import { montantAbonnement } from "@/lib/saas/abonnement";

// Opérateurs de la plateforme : paiements d'abonnement de tous les cabinets, demandes d'accès « cabinet de l'Ordre ».
export async function GET() {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  const [paiements, demandesOrdre] = await Promise.all([
    prismaSystem.paiementAbonnement.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prismaSystem.cabinet.findMany({ where: { ordreDemandeAt: { not: null }, ordreVerifie: false }, select: { id: true, nom: true, raisonSociale: true, numeroOrdre: true, ordreDemandeAt: true } }),
  ]);
  const cabinets = await prismaSystem.cabinet.findMany({ where: { id: { in: [...new Set(paiements.map((p) => p.cabinetId))] } }, select: { id: true, nom: true } });
  const nom = new Map(cabinets.map((c) => [c.id, c.nom]));
  const encaisse = paiements.filter((p) => p.statut === "PAYE").reduce((s, p) => s + p.montant, 0);
  const cabinetsListe = await prismaSystem.cabinet.findMany({ orderBy: { nom: "asc" }, take: 1000, select: { id: true, nom: true, raisonSociale: true } });
  return NextResponse.json({ paiements: paiements.map((p) => ({ ...p, cabinet: nom.get(p.cabinetId) ?? p.cabinetId })), demandesOrdre, encaisse, cabinets: cabinetsListe });
}

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = z.discriminatedUnion("action", [
    z.object({ action: z.literal("ordre"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), accorde: z.boolean() }),
    z.object({ action: z.literal("verifier"), paiementId: z.string().regex(/^[a-f0-9]{24}$/i) }),
    z.object({ action: z.literal("horsLigne"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), offre: z.enum(["PRO", "GOLD"]), periodicite: z.enum(["MENSUEL", "ANNUEL"]), utilisateurs: z.number().int().min(1).max(500), montant: z.number().int().positive().max(1e9).optional(), mode: z.enum(["VIREMENT", "ESPECES", "CHEQUE", "MOBILE_MONEY"]), reference: z.string().trim().max(100).optional() }),
    z.object({ action: z.literal("annuler"), paiementId: z.string().regex(/^[a-f0-9]{24}$/i), motif: z.string().trim().min(3).max(300) }),
  ]).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (p.data.action === "verifier") return NextResponse.json(await verifierPaiement(p.data.paiementId));
  await journalOperateur(session.email, `ABONNEMENT_${p.data.action.toUpperCase()}`, JSON.stringify(p.data), "cabinetId" in p.data ? p.data.cabinetId : null);
  if (p.data.action === "horsLigne") {
    const b = p.data;
    const montant = b.montant ?? montantAbonnement(b.offre, b.periodicite, b.utilisateurs).montant;
    const r = await enregistrerPaiementHorsLigne({ ...b, montant, operateurId: session.id });
    return "erreur" in r ? NextResponse.json({ error: r.erreur }, { status: 404 }) : NextResponse.json({ ok: true, message: `Paiement enregistré, reçu émis, abonnement actif jusqu'au ${r.fin?.toISOString().slice(0, 10)}.`, ...r });
  }
  if (p.data.action === "annuler") {
    const r = await annulerPaiementAbonnement(p.data.paiementId, p.data.motif, session.id);
    return "erreur" in r ? NextResponse.json({ error: r.erreur }, { status: 409 }) : NextResponse.json({ ok: true, message: "Paiement annulé : la période payée est retirée de l'abonnement." });
  }
  const { cabinetId, accorde } = p.data;
  await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: accorde ? { ordreVerifie: true } : { ordreDemandeAt: null } });
  await prismaSystem.auditLog.create({ data: { cabinetId, userId: session.id, action: "SAAS_ORDRE_VERIFICATION", entity: "Cabinet", entityId: cabinetId, details: accorde ? "Inscription à l'Ordre vérifiée : dossiers sans limite en offre Gratuit" : "Demande de vérification refusée" } }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
