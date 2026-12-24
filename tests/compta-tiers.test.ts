import { describe, expect, it } from "vitest";
import { balanceAgeeParTiers, lettrageAutomatique, prochainCodeTiers, tiersCompatible } from "@/lib/compta/tiers";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const l = (id: string, debit: number, credit: number, date: string, extra: object = {}) => ({ id, compte: "411100", tiersId: "t1", debit, credit, date: d(date), validee: true, ...extra });

describe("comptes de tiers", () => {
  it("codes et compatibilité", () => {
    expect(prochainCodeTiers("CLIENT", ["C0001", "C0007", "F0002"])).toBe("C0008");
    expect(tiersCompatible("411200", "411100")).toBe(true);
    expect(tiersCompatible("401100", "411100")).toBe(false);
  });
  it("lettrage automatique : pièce, paires, solde", () => {
    const g = lettrageAutomatique([
      l("a", 100, 0, "2027-01-01", { piece: "F1" }), l("b", 0, 60, "2027-01-05", { piece: "F1" }), l("c", 0, 40, "2027-01-06", { piece: "F1" }),
      l("d", 250, 0, "2027-01-02"), l("e", 0, 250, "2027-01-20"),
      l("f", 70, 0, "2027-01-03"), l("g", 30, 0, "2027-01-04"), l("h", 0, 100, "2027-01-25"),
      l("x", 999, 0, "2027-01-01", { tiersId: "t2" }),
    ]);
    expect(g).toEqual([["a", "b", "c"], ["d", "e"], ["f", "g", "h"]]);
  });
  it("balance âgée par tiers", () => {
    const b = balanceAgeeParTiers([{ tiersId: "t1", debit: 100, credit: 0, date: d("2027-01-01"), echeance: d("2027-01-31") }, { tiersId: "t1", debit: 50, credit: 0, date: d("2027-03-01") }], new Map([["t1", 30]]), d("2027-03-15"));
    expect(b.get("t1")).toMatchObject({ j31_60: 100, aEchoir: 50, solde: 150 });
  });
});
