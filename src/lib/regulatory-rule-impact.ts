import { clientConcerneObligation } from "@/lib/obligation-eligibility";

export type RegulatoryRuleScope = {
  country: string;
  obligationCode: string;
  category: string;
  clientTypes: readonly string[];
  fiscalRegimes: readonly string[];
  sectors: readonly string[];
  requiredTaxProfileFlags: readonly string[];
};

export type RegulatoryImpactClient = {
  id: string;
  name: string;
  country: string;
  type: string;
  fiscalRegime?: string | null;
  sector?: string | null;
  subjectToTva?: boolean;
  taxProfile: unknown;
};

export type RegulatoryRuleImpact = {
  currentCount: number;
  proposedCount: number;
  addedCount: number;
  removedCount: number;
  newlyAffected: Pick<RegulatoryImpactClient, "id" | "name">[];
  noLongerAffected: Pick<RegulatoryImpactClient, "id" | "name">[];
};

function eligible(rule: RegulatoryRuleScope | null, clients: readonly RegulatoryImpactClient[]) {
  if (!rule) return new Set<string>();
  const obligation = { id: rule.obligationCode, categorie: rule.category, pays: [rule.country] };
  return new Set(clients
    .filter((client) => clientConcerneObligation(obligation, { ...client, fiscalRegime: client.fiscalRegime ?? undefined }, rule))
    .map((client) => client.id));
}

/** Compare profile-based scope only; legal thresholds in free-text notes are not inferred. */
export function compareRegulatoryRuleImpact(
  currentRule: RegulatoryRuleScope | null,
  proposedRule: RegulatoryRuleScope,
  clients: readonly RegulatoryImpactClient[],
): RegulatoryRuleImpact {
  const current = eligible(currentRule, clients);
  const proposed = eligible(proposedRule, clients);
  const newlyAffected = clients.filter((client) => !current.has(client.id) && proposed.has(client.id));
  const noLongerAffected = clients.filter((client) => current.has(client.id) && !proposed.has(client.id));

  return {
    currentCount: current.size,
    proposedCount: proposed.size,
    addedCount: newlyAffected.length,
    removedCount: noLongerAffected.length,
    newlyAffected: newlyAffected.map(({ id, name }) => ({ id, name })),
    noLongerAffected: noLongerAffected.map(({ id, name }) => ({ id, name })),
  };
}
