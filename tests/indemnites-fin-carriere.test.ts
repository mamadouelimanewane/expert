import { describe, it, expect } from "vitest";
import {
  evaluerIndemnitesFinCarriere,
  calculerTauxIndemniteConventionnelle,
  type SalarieIFCInput,
  type HypothesesActuariellesInput,
} from "../src/lib/ohada/indemnites-fin-carriere";

describe("Moteur d'Évaluation Actuarielle IFC & Retraite (SYSCOHADA Art. 48 / Note 16)", () => {
  const hypotheses: HypothesesActuariellesInput = {
    pays: "Côte d'Ivoire",
    anneeInventaire: 2025,
    conventionCollective: "INTERPROFESSIONNELLE_GENERALE",
    ageRetraiteLegal: 60,
    tauxActualisationAnnuelPct: 6.8, // 6.8%
    tauxRevalorisationSalarialeAnnuelPct: 2.5, // 2.5%
    tauxRotationPersonnelMoyenPct: 3.0, // 3%
    optionProvisionnementBilanciel: true,
  };

  const effectifEchantillon: SalarieIFCInput[] = [
    {
      id: "SAL-01",
      matricule: "MTR-101",
      nomPrenom: "Kouamé Jean",
      categorie: "CADRE",
      ageActuel: 52,
      ancienneteAnnees: 18,
      salaireBrutMensuelXOF: 1_200_000,
    },
    {
      id: "SAL-02",
      matricule: "MTR-102",
      nomPrenom: "Diallo Awa",
      categorie: "AGENT_MAITRISE",
      ageActuel: 40,
      ancienneteAnnees: 8,
      salaireBrutMensuelXOF: 650_000,
    },
    {
      id: "SAL-03",
      matricule: "MTR-103",
      nomPrenom: "Traoré Moussa",
      categorie: "EMPLOYE_OUVRIER",
      ageActuel: 32,
      ancienneteAnnees: 4,
      salaireBrutMensuelXOF: 350_000,
    },
  ];

  it("calcule les barèmes conventionnels par tranches d'ancienneté", () => {
    // Ancienneté 4 ans employé : 4 * 30% = 1.2 mois
    expect(calculerTauxIndemniteConventionnelle(4, "EMPLOYE_OUVRIER", "INTERPROFESSIONNELLE_GENERALE")).toBeCloseTo(1.2);

    // Ancienneté 8 ans maîtrise : (5 * 30%) + (3 * 35%) = 1.5 + 1.05 = 2.55 mois
    expect(calculerTauxIndemniteConventionnelle(8, "AGENT_MAITRISE", "INTERPROFESSIONNELLE_GENERALE")).toBeCloseTo(2.55);

    // Ancienneté 18 ans cadre : (5 * 30%) + (5 * 40%) + (8 * 45%) = 1.5 + 2.0 + 3.6 = 7.1 mois
    expect(calculerTauxIndemniteConventionnelle(18, "CADRE", "INTERPROFESSIONNELLE_GENERALE")).toBeCloseTo(7.1);
  });

  it("calcule la DBO globale et les caractéristiques démographiques", () => {
    const bilan = evaluerIndemnitesFinCarriere(effectifEchantillon, hypotheses, 10_000_000);

    expect(bilan.effectifTotal).toBe(3);
    expect(bilan.totalValeurActuelleObligationDBO_XOF).toBeGreaterThan(0);
    expect(bilan.ageMoyenAnnees).toBeCloseTo((52 + 40 + 32) / 3, 1);
    expect(bilan.ancienneteMoyenneAnnees).toBeCloseTo((18 + 8 + 4) / 3, 1);
    expect(bilan.masseSalarialeMensuelleXOF).toBe(1_200_000 + 650_000 + 350_000);
  });

  it("génère des écritures SYSCOHADA de clôture équilibrées", () => {
    const bilan = evaluerIndemnitesFinCarriere(effectifEchantillon, hypotheses, 5_000_000);

    expect(bilan.ecrituresComptablesCloture.length).toBeGreaterThanOrEqual(2);
    const debit = bilan.ecrituresComptablesCloture.reduce((s, e) => s + e.debitXOF, 0);
    const credit = bilan.ecrituresComptablesCloture.reduce((s, e) => s + e.creditXOF, 0);
    expect(debit).toBe(credit);

    const ligne6914 = bilan.ecrituresComptablesCloture.find((e) => e.compte === "6914");
    const ligne194 = bilan.ecrituresComptablesCloture.find((e) => e.compte === "194");
    expect(ligne6914).toBeDefined();
    expect(ligne194).toBeDefined();
    expect(ligne6914?.debitXOF).toBe(ligne194?.creditXOF);
  });

  it("remplit rigoureusement le tableau Note 16 de la liasse fiscale", () => {
    const provisionInitiale = 8_000_000;
    const bilan = evaluerIndemnitesFinCarriere(effectifEchantillon, hypotheses, provisionInitiale);
    const note16 = bilan.tableauNote16SYSCOHADA;

    expect(note16.obligationDebutExerciceXOF).toBe(provisionInitiale);
    expect(note16.coutDesServicesRendusExerciceXOF).toBeGreaterThan(0);
    expect(note16.coutFinancierInteretXOF).toBe(Math.round(provisionInitiale * (hypotheses.tauxActualisationAnnuelPct / 100)));
    expect(note16.obligationClotureExerciceXOF).toBe(bilan.totalValeurActuelleObligationDBO_XOF);
  });
});
