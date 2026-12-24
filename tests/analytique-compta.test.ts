import { describe, expect, it } from "vitest";
import { budgetVsRealise, mensualiser, resultatParSection } from "@/lib/compta/analytique";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const lignes = [
  { compte: "601100", debit: 1000, credit: 0, date: d("2027-01-10"), ventilation: [{ sectionId: "a", pct: 60 }, { sectionId: "b", pct: 40 }] },
  { compte: "701100", debit: 0, credit: 3000, date: d("2027-01-15"), ventilation: [{ sectionId: "a", pct: 100 }] },
  { compte: "622000", debit: 500, credit: 0, date: d("2027-02-01") },
  { compte: "521000", debit: 9999, credit: 0, date: d("2027-02-01") },
];
describe("analytique et budgets", () => {
  it("résultat par section et non ventilé", () => {
    const r = resultatParSection(lignes, [{ id: "a", axe: "ACTIVITE" }, { id: "b", axe: "ACTIVITE" }], "ACTIVITE");
    expect(r.sections.find((s) => s.sectionId === "a")).toMatchObject({ charges: 600, produits: 3000, resultat: 2400 });
    expect(r.nonVentile).toEqual({ charges: 500, produits: 0 });
  });
  it("budget contre réalisé", () => {
    const b = budgetVsRealise([{ id: "1", compte: "60", sectionId: null, mensuel: mensualiser(12000) }, { id: "2", compte: "60", sectionId: "b", mensuel: mensualiser(1200) }], lignes, ["2027-01", "2027-02", "2027-03"], 1);
    expect(b[0]).toMatchObject({ budget: 2000, realise: 1000, ecart: -1000, taux: 50 });
    expect(b[1]).toMatchObject({ budget: 200, realise: 400, taux: 200 });
    expect(mensualiser(1000).reduce((a, x) => a + x, 0)).toBeCloseTo(1000);
  });
});
