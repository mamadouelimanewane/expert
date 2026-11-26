import { describe, expect, it } from "vitest";
import { evaluateYearEndCloseReadiness } from "@/lib/year-end-close-readiness";

describe("evaluateYearEndCloseReadiness", () => {
  it("allows closure only when all controls, periods and entries are ready", () => {
    const result = evaluateYearEndCloseReadiness({
      items: [{ status: "DONE", evidence: "REF-001" }, { status: "DONE", evidence: "REVUE 2025" }],
      lockedPeriods: 12,
      pendingEntries: 0,
    });

    expect(result.canClose).toBe(true);
    expect(result.completionPercent).toBe(100);
    expect(result.blockers).toEqual([]);
  });

  it("explains each independent blocker without treating a missing checklist as complete", () => {
    const result = evaluateYearEndCloseReadiness({
      items: [{ status: "DONE", evidence: "REF-001" }, { status: "PENDING" }, { status: "PENDING" }],
      lockedPeriods: 10,
      pendingEntries: 4,
    });

    expect(result.canClose).toBe(false);
    expect(result.completionPercent).toBe(33);
    expect(result.blockers.map((blocker) => [blocker.code, blocker.count])).toEqual([
      ["CHECKLIST", 2],
      ["PERIODS", 2],
      ["JOURNALS", 4],
    ]);
  });

  it("does not allow closure when no checklist items were initialized", () => {
    const result = evaluateYearEndCloseReadiness({ items: [], lockedPeriods: 12, pendingEntries: 0 });
    expect(result.canClose).toBe(false);
    expect(result.blockers[0]?.code).toBe("CHECKLIST");
  });

  it("does not treat a completed control without a usable evidence reference as ready", () => {
    const result = evaluateYearEndCloseReadiness({
      items: [{ status: "DONE", evidence: "   " }],
      lockedPeriods: 12,
      pendingEntries: 0,
    });
    expect(result.canClose).toBe(false);
    expect(result.completedChecklistItems).toBe(0);
    expect(result.blockers[0]?.code).toBe("CHECKLIST");
  });
});
