import { describe, expect, it } from "vitest";
import { avancementTenue, rentabiliteDossier } from "@/lib/cabinet/rentabilite-dossier";

describe("rentabilité par dossier", () => {
  it("facturation à l'avancement et alertes", () => {
    const r = rentabiliteDossier({ honorairesPrevus: 1_200_000, heures: 40, coutTemps: 400_000, heuresSansCout: 0, factureHT: 300_000, encaisseTTC: 354_000, avancement: 0.5 });
    expect(r).toMatchObject({ avancement: 50, aFacturer: 300_000, marge: -100_000, resteAEncaisser: 0 });
    expect(r.alertes[0]).toMatch(/300.000/);
    expect(rentabiliteDossier({ honorairesPrevus: 0, heures: 10, coutTemps: 0, heuresSansCout: 10, factureHT: 0, encaisseTTC: 0, avancement: 0 }).alertes).toHaveLength(2);
  });
  it("avancement", () => {
    expect(avancementTenue(6, 12, 9, 9)).toBeCloseTo(0.6);
  });
});
