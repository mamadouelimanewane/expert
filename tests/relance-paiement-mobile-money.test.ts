import { describe, it, expect } from "vitest";
import {
  genererLienPaiementMobile,
  genererScenariosRelances,
  calculerSyntheseRecouvrement,
  type FactureClientCreance,
} from "@/lib/ohada/relance-paiement-mobile-money";

describe("Pack 23: Relances Clients Intelligentes & Mobile Money Direct", () => {
  it("génère un lien de paiement Wave avec frais plafonnés", () => {
    const res = genererLienPaiementMobile("WAVE", "2025-0042", 1_000_000, "SARL IMPORT EXPORT");
    expect(res.lien).toContain("pay.wave.com");
    expect(res.lien).toContain("ref=FAC-20250042");
    expect(res.lien).toContain("amount=1000000");
    // Frais Wave 1% plafonnés à 5000 XOF
    expect(res.fraisEstimes).toBe(5000);
  });

  it("génère les 3 niveaux de relance avec base juridique AUPSRVE adaptée", () => {
    const creances: FactureClientCreance[] = [
      {
        id: "fac-1",
        numeroFacture: "FAC-101",
        clientNom: "Entreprise Alpha",
        clientTelephone: "+221 77 123 45 67",
        dateEmission: "2025-04-10",
        dateEcheance: "2025-05-10", // 5 jours de retard au 15/05
        montantTTCXOF: 250_000,
        montantRestantDuXOF: 250_000,
        joursRetard: 5,
      },
      {
        id: "fac-2",
        numeroFacture: "FAC-102",
        clientNom: "Société Beta",
        clientTelephone: "+225 07 44 55 66",
        dateEmission: "2025-03-01",
        dateEcheance: "2025-03-31", // 45 jours de retard
        montantTTCXOF: 1_200_000,
        montantRestantDuXOF: 1_200_000,
        joursRetard: 45,
      },
      {
        id: "fac-3",
        numeroFacture: "FAC-103",
        clientNom: "Holding Gamma",
        clientTelephone: "+229 97 11 22 33",
        dateEmission: "2025-01-01",
        dateEcheance: "2025-01-31", // > 90 jours de retard
        montantTTCXOF: 3_500_000,
        montantRestantDuXOF: 3_500_000,
        joursRetard: 104,
      },
    ];

    const scenarios = genererScenariosRelances(creances, "2025-05-15");
    expect(scenarios.length).toBe(3);

    // Niveau 1
    expect(scenarios[0].niveau).toBe("NIVEAU_1_RAPPEL");
    expect(scenarios[0].messagePersonnalise).toContain("arrivée à échéance");
    expect(scenarios[0].lienPaiementMobileMoney).toContain("pay.wave.com");

    // Niveau 2
    expect(scenarios[1].niveau).toBe("NIVEAU_2_FERME");
    expect(scenarios[1].operateurRecommande).toBe("ORANGE_MONEY");

    // Niveau 3
    expect(scenarios[2].niveau).toBe("NIVEAU_3_MISE_EN_DEMEURE");
    expect(scenarios[2].baseJuridiqueAupsrve).toContain("AUPSRVE");
    expect(scenarios[2].operateurRecommande).toBe("MTN_MOMO");
  });

  it("calcule la synthèse globale et la balance âgée des créances", () => {
    const creances: FactureClientCreance[] = [
      {
        id: "c-1",
        numeroFacture: "F-1",
        clientNom: "Client A",
        clientTelephone: "+221 77 000 00 00",
        dateEmission: "2025-05-01",
        dateEcheance: "2025-05-31", // Non échue
        montantTTCXOF: 500_000,
        montantRestantDuXOF: 500_000,
        joursRetard: 0,
      },
      {
        id: "c-2",
        numeroFacture: "F-2",
        clientNom: "Client B",
        clientTelephone: "+221 77 111 11 11",
        dateEmission: "2025-04-01",
        dateEcheance: "2025-04-30", // 15 jours de retard
        montantTTCXOF: 800_000,
        montantRestantDuXOF: 800_000,
        joursRetard: 15,
      },
    ];

    const synthese = calculerSyntheseRecouvrement(creances, "2025-05-15");
    expect(synthese.totalCreancesXOF).toBe(1_300_000);
    expect(synthese.totalNonEchuesXOF).toBe(500_000);
    expect(synthese.totalEchuesXOF).toBe(800_000);
    expect(synthese.nombreFacturesEchues).toBe(1);
    expect(synthese.repartitionParTranche.de1a30Jours).toBe(800_000);
  });
});
