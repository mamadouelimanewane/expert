import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estOperateurSession } from "@/lib/ia/compteur";

// Reçu d'un paiement d'abonnement confirmé : visible par le cabinet concerné et par les opérateurs de la plateforme.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Reçu introuvable." }, { status: 404 });
  const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id } });
  if (!p || !["PAYE", "ANNULE"].includes(p.statut) || !p.numeroRecu || (p.cabinetId !== session.cabinetId && !estOperateurSession(session))) return NextResponse.json({ error: "Reçu introuvable." }, { status: 404 });
  const c = await prismaSystem.cabinet.findUnique({ where: { id: p.cabinetId }, select: { nom: true, raisonSociale: true, adresse: true, ville: true, pays: true, ninea: true, email: true } });
  return NextResponse.json({
    recu: { numero: p.numeroRecu, date: p.confirmeAt, offre: p.offre, periodicite: p.periodicite, utilisateurs: p.utilisateurs, montant: p.montant, codePromo: p.codePromo ?? null, remise: p.remise ?? null, periodeDebut: p.periodeDebut, periodeFin: p.periodeFin, reference: p.referenceVersus ?? p.referenceExterne, modeReglement: p.modeReglement ?? "EN_LIGNE", annule: p.statut === "ANNULE" ? { le: p.annuleAt, motif: p.annuleMotif } : null },
    client: c,
    emetteur: { nom: process.env.SAAS_EMETTEUR_NOM || "Cabinet 360", adresse: process.env.SAAS_EMETTEUR_ADRESSE || "Dakar, Sénégal", ninea: process.env.SAAS_EMETTEUR_NINEA || null },
  });
}
