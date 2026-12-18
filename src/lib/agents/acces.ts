import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";

// ─────────────────────────────────────────────────────────────────────────────
// Accès aux agents IA : réservés au niveau Complet (formules PREMIUM et
// ENTERPRISE), parce que chaque passage d'agent consomme de l'IA payante.
//
// Pendant la phase de test, tous les cabinets y ont accès. La restriction
// s'active en ajoutant AGENTS_RESERVES_COMPLET=actif dans les variables
// d'environnement (Vercel), sans nouveau déploiement de code.
// ─────────────────────────────────────────────────────────────────────────────

import { planDonneAccesAgents, restrictionAgentsActive } from "./acces-regles";
export { PLANS_AVEC_AGENTS, planDonneAccesAgents, restrictionAgentsActive } from "./acces-regles";

/** null si l'accès est accordé, sinon la réponse 402 à renvoyer. */
export async function refusAgents(cabinetId: string | null | undefined): Promise<NextResponse | null> {
  if (!restrictionAgentsActive()) return null;
  if (!cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const c = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId }, select: { plan: true } });
  if (planDonneAccesAgents(c?.plan)) return null;
  return NextResponse.json({ error: "Les agents IA font partie du niveau Complet (50 000 F CFA par utilisateur et par mois, IA comprise). Passez à ce niveau depuis la page Tarifs pour les utiliser.", niveauRequis: "COMPLET" }, { status: 402 });
}
