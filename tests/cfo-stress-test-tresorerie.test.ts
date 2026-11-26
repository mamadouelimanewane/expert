import { describe, it, expect } from "vitest";
import {
  executerStressTestTresorerie,
  type FluxHebdomadairePrevu,
  type StressTestScenarioParametres,
} from "@/lib/ohada/cfo-stress-test-tresorerie";

describe("Pack 27: Assistant CFO Virtuel & Stress-Test de Trésorerie Dynamique", () => {
  const fluxTest: FluxHebdomadairePrevu[] = [
    { semaine: "S1", dateDebut: "2025-06-02", encaissementsAttendusXOF: 10_000_000, decaissementsAttendusXOF: 6_000_000 },
    { semaine: "S2", dateDebut: "2025-06-09", encaissementsAttendusXOF: 8_000_000, decaissementsAttendusXOF: 7_000_000 },
    { semaine: "S3", dateDebut: "2025-06-16", encaissementsAttendusXOF: 12_000_000, decaissementsAttendusXOF: 15_000_000, partDecaissementsEnDevisesUSD: 8_000_000 },
    { semaine: "S4", dateDebut: "2025-06-23", encaissementsAttendusXOF: 5_000_000, decaissementsAttendusXOF: 4_000_000 },
  ];

  it("simule une trésorerie stable sans choc de crise", () => {
    const params: StressTestScenarioParametres = {
      soldeInitialXOF: 10_000_000,
      seuilSecuriteMinimumXOF: 3_000_000,
      retardClientMajeurMontantXOF: 0,
      retardClientNombreSemaines: 0,
      hausseCoursDeviseUSDPercent: 0,
      investissementImmediatCapexXOF: 0,
      recrutementMasseSalarialeMensuelleXOF: 0,
    };

    const rapport = executerStressTestTresorerie(fluxTest, params);
    expect(rapport.soldeInitialXOF).toBe(10_000_000);
    expect(rapport.semaineRuptureCash).toBeNull();
    expect(rapport.soldeLePlusBasXOF).toBeGreaterThan(0);
    expect(rapport.cashRunwaySemaines).toBe(4);
    expect(rapport.recommandationsCfoNarratives[0]).toContain("RÉSILIENCE VALIDÉE");
  });

  it("détecte une rupture de trésorerie en cas de décalage client et hausse du dollar", () => {
    const paramsStress: StressTestScenarioParametres = {
      soldeInitialXOF: 5_000_000,
      seuilSecuriteMinimumXOF: 2_000_000,
      retardClientMajeurMontantXOF: 8_000_000, // Client retarde 8M sur S1 et S2
      retardClientNombreSemaines: 2,
      hausseCoursDeviseUSDPercent: 10, // +10% sur les 8M USD de S3 = +800 000 XOF
      investissementImmediatCapexXOF: 2_000_000, // Investissement imprévu
      recrutementMasseSalarialeMensuelleXOF: 1_000_000,
    };

    const rapport = executerStressTestTresorerie(fluxTest, paramsStress);
    expect(rapport.surcoutDeviseForexXOF).toBe(800_000);
    expect(rapport.semaineRuptureCash).not.toBeNull();
    expect(rapport.deficitTresorerieMaxXOF).toBeGreaterThan(0);
    expect(rapport.recommandationsCfoNarratives.some((r) => r.includes("ALERTE RUPTURE"))).toBe(true);
  });
});
