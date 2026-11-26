import { describe, expect, it } from "vitest";
import { compareRegulatoryRuleImpact, type RegulatoryImpactClient, type RegulatoryRuleScope } from "@/lib/regulatory-rule-impact";

const base: RegulatoryRuleScope = {
  country: "SN", obligationCode: "tva-mensuelle", category: "TVA",
  clientTypes: ["ENTREPRISE"], fiscalRegimes: [], sectors: [], requiredTaxProfileFlags: ["vatRegistered"],
};

const clients: RegulatoryImpactClient[] = [
  { id: "eligible", name: "Client TVA", country: "SN", type: "ENTREPRISE", subjectToTva: true, taxProfile: {} },
  { id: "new", name: "Nouveau client", country: "SN", type: "ENTREPRISE", subjectToTva: false, taxProfile: { vatRegistered: true } },
  { id: "other-country", name: "Autre pays", country: "CI", type: "ENTREPRISE", subjectToTva: true, taxProfile: {} },
];

describe("compareRegulatoryRuleImpact", () => {
  it("compares current and proposed eligible client cohorts without crossing countries", () => {
    const result = compareRegulatoryRuleImpact(base, { ...base, requiredTaxProfileFlags: [] }, clients);
    expect(result.currentCount).toBe(1);
    expect(result.proposedCount).toBe(2);
    expect(result.addedCount).toBe(1);
    expect(result.removedCount).toBe(0);
    expect(result.newlyAffected.map((client) => client.id)).toEqual(["eligible"]);
    expect(result.noLongerAffected).toEqual([]);
  });

  it("returns the proposed scope as new coverage when no version is currently active", () => {
    const result = compareRegulatoryRuleImpact(null, base, clients);
    expect(result.currentCount).toBe(0);
    expect(result.proposedCount).toBe(1);
    expect(result.addedCount).toBe(1);
    expect(result.removedCount).toBe(0);
  });
});
