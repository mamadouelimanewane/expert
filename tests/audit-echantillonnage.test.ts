import { describe, expect, it } from "vitest";
import { evaluerAttributs, evaluerMonetaire, facteurFiabilite, tailleAttributs, tailleMonetaire, tirageAleatoire, tirageMonetaire, tirageSystematique } from "@/lib/audit/echantillonnage";

describe("échantillonnage ISA 530", () => {
  it("facteurs de fiabilité de Poisson", () => {
    expect(facteurFiabilite(0, 0.95)).toBeCloseTo(2.996, 2);
    expect(facteurFiabilite(1, 0.95)).toBeCloseTo(4.744, 2);
    expect(facteurFiabilite(0, 0.9)).toBeCloseTo(2.303, 2);
  });
  it("taille en unités monétaires", () => {
    const r = tailleMonetaire({ valeurPopulation: 100_000_000, anomalieTolerable: 5_000_000, anomalieAttendue: 0, confiance: 0.95 });
    expect("taille" in r && r.taille).toBe(60);
    const r2 = tailleMonetaire({ valeurPopulation: 100_000_000, anomalieTolerable: 5_000_000, anomalieAttendue: 1_000_000, confiance: 0.95 });
    expect("taille" in r2 && r2.taille).toBeGreaterThan(60);
    expect("erreur" in tailleMonetaire({ valeurPopulation: 1, anomalieTolerable: 1, anomalieAttendue: 2, confiance: 0.95 })).toBe(true);
  });
  it("taille par attributs : 59 pour 95 % / 5 % / 0", () => {
    const r = tailleAttributs({ tauxTolerable: 0.05, tauxAttendu: 0, confiance: 0.95 });
    expect(r).toEqual({ taille: 59, deviationsAdmises: 0 });
  });
  it("tirages reproductibles", () => {
    expect(tirageAleatoire(100, 10, 42)).toEqual(tirageAleatoire(100, 10, 42));
    expect(tirageAleatoire(100, 10, 42)).not.toEqual(tirageAleatoire(100, 10, 43));
    expect(tirageSystematique(100, 10, 7)).toHaveLength(10);
    const m = tirageMonetaire([{ ref: "A", montant: 900 }, { ref: "B", montant: 50 }, { ref: "C", montant: 50 }], 2, 1);
    expect(m.selection.find((s) => s.ref === "A")?.cle).toBe(true);
  });
  it("évaluation", () => {
    const sans = evaluerMonetaire({ anomalies: [], intervalle: 1_000_000, confiance: 0.95, anomalieTolerable: 5_000_000 });
    expect(sans.borneSuperieure).toBe(2_995_732);
    expect(sans.acceptable).toBe(true);
    const avec = evaluerMonetaire({ anomalies: [{ ref: "x", valeurComptable: 100_000, valeurAuditee: 50_000 }], intervalle: 1_000_000, confiance: 0.95, anomalieTolerable: 3_500_000 });
    expect(avec.extrapolee).toBe(500_000);
    expect(avec.acceptable).toBe(false);
    expect(evaluerAttributs({ taille: 59, deviations: 0, confiance: 0.95, tauxTolerable: 0.05 }).acceptable).toBe(true);
    expect(evaluerAttributs({ taille: 59, deviations: 2, confiance: 0.95, tauxTolerable: 0.05 }).acceptable).toBe(false);
  });
});
