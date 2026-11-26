import { describe, expect, it } from "vitest";
import {
  optimiserPlanRemboursement,
  type InputOptimiseurRemboursement,
} from "@/lib/ohada/optimiseur-remboursement";

const baseInput: InputOptimiseurRemboursement = {
  capitalXOF: 100_000_000,
  tauxAnnuelPourcent: 9,
  dureeMois: 36,
  differeMois: 6,
  ebeAnnuelXOF: 65_000_000,
};

describe("Optimiseur de plan de remboursement OHADA", () => {
  it("génère les 3 scénarios avec le bon nombre d'échéances et capital soldé à 0", () => {
    const res = optimiserPlanRemboursement(baseInput);
    expect(res.scenarios).toHaveLength(3);
    for (const sc of res.scenarios) {
      expect(sc.echeances).toHaveLength(36);
      expect(sc.echeances[sc.echeances.length - 1].capitalRestantFinXOF).toBe(0);
    }
  });

  it("montre que l'amortissement constant coûte moins d'intérêts que les annuités constantes et le différé", () => {
    const res = optimiserPlanRemboursement(baseInput);
    const annuite = res.scenarios.find((s) => s.type === "ANNUITES_CONSTANTES")!;
    const amortConst = res.scenarios.find((s) => s.type === "AMORTISSEMENT_CONSTANT")!;
    const differe = res.scenarios.find((s) => s.type === "DIFFERE_PARTIEL")!;

    expect(amortConst.totalInteretsXOF).toBeLessThan(annuite.totalInteretsXOF);
    expect(annuite.totalInteretsXOF).toBeLessThan(differe.totalInteretsXOF);
    expect(res.economieInteretsMaxXOF).toBe(differe.totalInteretsXOF - amortConst.totalInteretsXOF);
  });

  it("préserve le capital durant la période de différé partiel (amortissement = 0)", () => {
    const res = optimiserPlanRemboursement(baseInput);
    const differe = res.scenarios.find((s) => s.type === "DIFFERE_PARTIEL")!;
    for (let i = 0; i < 6; i++) {
      expect(differe.echeances[i].amortissementXOF).toBe(0);
      expect(differe.echeances[i].capitalRestantFinXOF).toBe(100_000_000);
    }
  });

  it("recommande AMORTISSEMENT_CONSTANT quand l'EBE assure un DSCR min >= 1.25", () => {
    const res = optimiserPlanRemboursement({ ...baseInput, ebeAnnuelXOF: 80_000_000 });
    expect(res.scenarioRecommande).toBe("AMORTISSEMENT_CONSTANT");
  });

  it("recommande DIFFERE_PARTIEL quand le DSCR min est tendu (< 1.25)", () => {
    const res = optimiserPlanRemboursement({ ...baseInput, ebeAnnuelXOF: 35_000_000 });
    expect(res.scenarioRecommande).toBe("DIFFERE_PARTIEL");
  });
});
