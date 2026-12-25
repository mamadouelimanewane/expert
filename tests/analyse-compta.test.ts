import { describe, expect, it } from "vitest";
import { commentaireAnalyse, ratios, soldesIntermediaires } from "@/lib/compta/analyse";

const agr = (o: Record<string, number>) => Object.entries(o).map(([compte, v]) => ({ compte, debit: v > 0 ? v : 0, credit: v < 0 ? -v : 0 }));
const n = agr({ "701": -10_000_000, "706": -5_000_000, "601": 6_000_000, "605": 1_000_000, "622": 1_200_000, "661": 3_000_000, "681": 500_000, "671": 200_000, "891": 900_000, "101": -5_000_000, "245": 4_000_000, "2845": -800_000, "411": 3_540_000, "401": -2_000_000, "521": 1_000_000, "162": -3_000_000 });
describe("analyse financière", () => {
  it("soldes intermédiaires de gestion", () => {
    const s = soldesIntermediaires(n);
    expect(s).toMatchObject({ chiffreAffaires: 15_000_000, margeCommerciale: 4_000_000, valeurAjoutee: 6_800_000, excedentBrut: 3_800_000, resultatExploitation: 3_300_000, resultatFinancier: -200_000, resultatNet: 2_200_000 });
  });
  it("ratios et commentaire", () => {
    const r = ratios(n);
    expect(r).toMatchObject({ capitauxPropres: 7_200_000, actifImmobilise: 3_200_000, fondsRoulement: 7_000_000, tauxMarge: 40, delaiClientsJours: 72 });
    const c = commentaireAnalyse({ sig: soldesIntermediaires(n), ratios: r }, { sig: { ...soldesIntermediaires(n), chiffreAffaires: 12_000_000 }, ratios: r });
    expect(c[0]).toMatch(/hausse de 25 %/);
  });
});
