import { describe, expect, it } from "vitest";
import { evaluateMonthlyCloseReadiness } from "@/lib/monthly-close-readiness";

describe("evaluateMonthlyCloseReadiness", () => {
  const complete = [
    { key: "CASH", status: "DONE", evidence: "Rapprochement banque" },
    { key: "TAX", status: "DONE", evidence: "Déclaration TVA" },
    { key: "REVIEW", status: "PENDING", evidence: null },
  ];

  it("permits preparation for independent review only with proofs, locked period and no pending entries", () => {
    const result = evaluateMonthlyCloseReadiness({ items: complete, locked: true, pendingEntries: 0 });
    expect(result.canRequestReview).toBe(true);
    expect(result.completedControls).toBe(2);
    expect(result.totalControls).toBe(2);
    expect(result.blockers).toEqual([]);
  });

  it("excludes the reviewer sign-off from preparation controls and reports blockers", () => {
    const result = evaluateMonthlyCloseReadiness({ items: [{ key: "CASH", status: "DONE", evidence: " " }, ...complete.slice(2)], locked: false, pendingEntries: 3 });
    expect(result.canRequestReview).toBe(false);
    expect(result.blockers.map((blocker) => [blocker.code, blocker.count])).toEqual([["CONTROLS", 1], ["PERIOD", 1], ["ENTRIES", 3]]);
  });
});
