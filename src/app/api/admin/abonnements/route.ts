import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { verifierPaiement } from "@/lib/saas/abonnement-serveur";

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
  return NextResponse.json({ paiements: paiements.map((p) => ({ ...p, cabinet: nom.get(p.cabinetId) ?? p.cabinetId })), demandesOrdre, encaisse });
}

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = z.discriminatedUnion("action", [
    z.object({ action: z.literal("ordre"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), accorde: z.boolean() }),
    z.object({ action: z.literal("verifier"), paiementId: z.string().regex(/^[a-f0-9]{24}$/i) }),
  ]).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (p.data.action === "verifier") return NextResponse.json(await verifierPaiement(p.data.paiementId));
  const { cabinetId, accorde } = p.data;
  await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: accorde ? { ordreVerifie: true } : { ordreDemandeAt: null } });
  await prismaSystem.auditLog.create({ data: { cabinetId, userId: session.id, action: "SAAS_ORDRE_VERIFICATION", entity: "Cabinet", entityId: cabinetId, details: accorde ? "Inscription à l'Ordre vérifiée : dossiers sans limite en offre Gratuit" : "Demande de vérification refusée" } }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
