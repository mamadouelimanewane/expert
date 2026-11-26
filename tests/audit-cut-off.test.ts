import { describe, it, expect } from "vitest";
import {
  auditerEtTraiterCutOff,
  calculerQuotePartNPlus1,
  type ContexteCutOffInput,
} from "../src/lib/ohada/audit-cut-off";

describe("Moteur d'Audit de Coupure des Comptes (Cut-Off) & Extournes SYSCOHADA", () => {
  it("calcule avec exactitude le prorata temporis en jours pour une charge à cheval", () => {
    // Assurance annuelle du 01/07/2024 au 30/06/2025 (365 jours) = 12 000 000 XOF
    // Clôture au 31/12/2024 -> premier semestre en N, second semestre en N+1
    const split = calculerQuotePartNPlus1(12_000_000, "2024-07-01", "2025-06-30", "2024-12-31");

    expect(split.montantNPlus1).toBeGreaterThan(5_900_000);
    expect(split.montantNPlus1).toBeLessThan(6_100_000);
    expect(split.montantN + split.montantNPlus1).toBe(12_000_000);
  });

  it("gère l'ensemble des régularisations FNP, CCA, FAE, PCA et équilibre les écritures", () => {
    const contexte: ContexteCutOffInput = {
      exerciceCloture: 2024,
      dateClotureExercice: "2024-12-31",
      lignes: [
        {
          id: "PIECE-FNP-1",
          typeOperation: "FNP",
          tiersNom: "FOURNISSEUR MATIÈRES CI",
          designation: "Livraison matières premières du 27 décembre",
          compteChargeOuProduit: "6011",
          montantTotalHTXOF: 10_000_000,
          tauxTVAPct: 18,
          dateLivraisonOuPrestation: "2024-12-27",
        },
        {
          id: "PIECE-CCA-2",
          typeOperation: "CCA",
          tiersNom: "ASSURANCES DU GOLFE",
          designation: "Prime annuelle flotte véhicules",
          compteChargeOuProduit: "625",
          montantTotalHTXOF: 6_000_000,
          tauxTVAPct: 0,
          dateLivraisonOuPrestation: "2024-10-01",
          periodeCouvertureDebut: "2024-10-01",
          periodeCouvertureFin: "2025-09-30",
        },
        {
          id: "PIECE-FAE-3",
          typeOperation: "FAE",
          tiersNom: "CLIENT EXPORT BURKINA",
          designation: "Expédition marchandises achevée le 30 décembre",
          compteChargeOuProduit: "7011",
          montantTotalHTXOF: 15_000_000,
          tauxTVAPct: 18,
          dateLivraisonOuPrestation: "2024-12-30",
        },
        {
          id: "PIECE-PCA-4",
          typeOperation: "PCA",
          tiersNom: "CLIENT LOCAL ABIDJAN",
          designation: "Abonnement annuel logiciel maintenance",
          compteChargeOuProduit: "706",
          montantTotalHTXOF: 4_000_000,
          tauxTVAPct: 0,
          dateLivraisonOuPrestation: "2024-11-01",
          periodeCouvertureDebut: "2024-11-01",
          periodeCouvertureFin: "2025-10-31",
        },
      ],
    };

    const bilan = auditerEtTraiterCutOff(contexte);

    expect(bilan.totalFNP_HTXOF).toBe(10_000_000);
    expect(bilan.totalFAE_HTXOF).toBe(15_000_000);
    expect(bilan.totalCCA_HTXOF).toBeGreaterThan(0);
    expect(bilan.totalPCA_HTXOF).toBeGreaterThan(0);

    // Vérification de l'équilibre Débit = Crédit au 31/12/N
    const debit31Dec = bilan.ecrituresInventaire31Decembre.reduce((s, e) => s + e.debitXOF, 0);
    const credit31Dec = bilan.ecrituresInventaire31Decembre.reduce((s, e) => s + e.creditXOF, 0);
    expect(debit31Dec).toBe(credit31Dec);

    // Vérification de l'extourne au 01/01/N+1
    expect(bilan.ecrituresExtourne1erJanvier.length).toBe(bilan.ecrituresInventaire31Decembre.length);
    const debitExtourne = bilan.ecrituresExtourne1erJanvier.reduce((s, e) => s + e.debitXOF, 0);
    const creditExtourne = bilan.ecrituresExtourne1erJanvier.reduce((s, e) => s + e.creditXOF, 0);
    expect(debitExtourne).toBe(creditExtourne);
    expect(debitExtourne).toBe(credit31Dec);

    // Points CAC générés
    expect(bilan.pointsControleCAC.length).toBeGreaterThanOrEqual(4);
  });
});
