// Règles pures d'accès aux agents (voir acces.ts).
export const PLANS_AVEC_AGENTS = ["PREMIUM", "ENTERPRISE"];

export function restrictionAgentsActive(): boolean {
  return process.env.AGENTS_RESERVES_COMPLET === "actif";
}

export function planDonneAccesAgents(plan: string | null | undefined): boolean {
  return !!plan && PLANS_AVEC_AGENTS.includes(plan);
}
