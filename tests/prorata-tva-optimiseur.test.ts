import { describe, it, expect } from "vitest";
import {
  calculerProrataTVA,
  optimiserDeductionsTVA,
  ContexteTVAEntreprise,
  ChiffreAffairesProrataInput,
} from "../src/lib/ohada/prorata-tva-optimiseur";

describe("Moteur d'Optimisation du Prorata de TVA (OHADA / UEMOA / CEMAC)", () => {
  it("calcule le prorata avec arrondi supérieur à l'unité en droit UEMOA", () => {
    const ca: ChiffreAffairesProrataInput = {
      caTaxableLocalXOF: 84_100_000,
      caExportationsTaxablesXOF: 0,
      caActivitesExonereesSansDroitXOF: 15_900_000,
      autresProduitsHorsChampXOF: 0,
    };
    // 84.1M / 100M = 84.1% -> Arrondi supérieur = 85%
    const prorata = calculerProrataTVA(ca);
    expect(prorata).toBe(85);
  });

  it("gère le prorata à 100% si le chiffre d'affaires est nul ou purement taxable", () => {
    expect(
      calculerProrataTVA({
        caTaxableLocalXOF: 0,
        caExportationsTaxablesXOF: 0,
        caActivitesExonereesSansDroitXOF: 0,
        autresProduitsHorsChampXOF: 0,
      })
    ).toBe(100);

    expect(
      calculerProrataTVA({
        caTaxableLocalXOF: 50_000_000,
        caExportationsTaxablesXOF: 20_000_000,
        caActivitesExonereesSansDroitXOF: 0,
        autresProduitsHorsChampXOF: 0,
      })
    ).toBe(100);
  });

  it("applique les exclusions légales de plein droit (véhicules tourisme, réceptions)", () => {
    const contexte: ContexteTVAEntreprise = {
      pays: "Côte d'Ivoire",
      anneeFiscale: 2025,
      chiffreAffairesProrata: {
        caTaxableLocalXOF: 100_000_000,
        caExportationsTaxablesXOF: 0,
        caActivitesExonereesSansDroitXOF: 0,
        autresProduitsHorsChampXOF: 0,
      },
      depenses: [
        {
          id: "DEP-1",
          designation: "Achat Berline de fonction direction",
          categorie: "VEHICULE_TOURISME",
          montantHTXOF: 30_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 5_400_000,
          secteurUtilisation: "ACTIVITE_TAXABLE",
          justificatifConforme: true,
        },
        {
          id: "DEP-2",
          designation: "Carburant véhicule de tourisme",
          categorie: "CARBURANT_VEHICULE_TOURISME",
          montantHTXOF: 1_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 180_000,
          secteurUtilisation: "ACTIVITE_TAXABLE",
          justificatifConforme: true,
        },
        {
          id: "DEP-3",
          designation: "Dîner gala fin d'année restaurant",
          categorie: "FRAIS_RECEPTION_RESTAURATION",
          montantHTXOF: 2_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 360_000,
          secteurUtilisation: "ACTIVITE_TAXABLE",
          justificatifConforme: true,
        },
      ],
    };

    const resultat = optimiserDeductionsTVA(contexte);
    expect(resultat.totalTVADeductibleXOF).toBe(0);
    expect(resultat.totalTVARejeteeXOF).toBe(5_400_000 + 180_000 + 360_000);
    expect(resultat.lignes.every((l) => l.coefAdmission === 0)).toBe(true);
  });

  it("gère l'affectation directe et l'usage mixte selon le prorata", () => {
    const contexte: ContexteTVAEntreprise = {
      pays: "Sénégal",
      anneeFiscale: 2025,
      chiffreAffairesProrata: {
        caTaxableLocalXOF: 80_000_000, // 80%
        caExportationsTaxablesXOF: 0,
        caActivitesExonereesSansDroitXOF: 20_000_000, // 20%
        autresProduitsHorsChampXOF: 0,
      },
      depenses: [
        {
          id: "D-TAX",
          designation: "Matières premières activité taxable",
          categorie: "MARCHANDISES_MATIERES",
          montantHTXOF: 10_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 1_800_000,
          secteurUtilisation: "ACTIVITE_TAXABLE",
          justificatifConforme: true,
        },
        {
          id: "D-EXO",
          designation: "Fournitures laboratoire clinique exonérée",
          categorie: "SERVICES_EXPLOITATION",
          montantHTXOF: 5_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 900_000,
          secteurUtilisation: "ACTIVITE_EXONEREE",
          justificatifConforme: true,
        },
        {
          id: "D-MIX",
          designation: "Honoraires avocat conseil siège",
          categorie: "SERVICES_EXPLOITATION",
          montantHTXOF: 2_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 360_000,
          secteurUtilisation: "USAGE_MIXTE",
          justificatifConforme: true,
        },
      ],
    };

    const resultat = optimiserDeductionsTVA(contexte);
    expect(resultat.tauxProrataDeductionCalcule_pct).toBe(80);

    // D-TAX : 100% déductible = 1 800 000
    // D-EXO : 0% déductible = 0
    // D-MIX : 80% déductible = 288 000
    expect(resultat.totalTVADeductibleXOF).toBe(1_800_000 + 288_000);
    expect(resultat.totalTVARejeteeXOF).toBe(900_000 + 72_000);

    // Écritures SYSCOHADA équilibrées
    const debitTotal = resultat.odRegularisationSYSCOHADA.reduce((acc, l) => acc + l.debitXOF, 0);
    const creditTotal = resultat.odRegularisationSYSCOHADA.reduce((acc, l) => acc + l.creditXOF, 0);
    expect(debitTotal).toBe(creditTotal);
    expect(creditTotal).toBe(1_800_000 + 900_000 + 360_000);
  });

  it("détecte les factures non conformes et émet des alertes", () => {
    const contexte: ContexteTVAEntreprise = {
      pays: "Bénin",
      anneeFiscale: 2025,
      chiffreAffairesProrata: {
        caTaxableLocalXOF: 50_000_000,
        caExportationsTaxablesXOF: 0,
        caActivitesExonereesSansDroitXOF: 50_000_000,
        autresProduitsHorsChampXOF: 0,
      },
      depenses: [
        {
          id: "D-SANS-NIF",
          designation: "Réparation climatisation sans facture normalisée",
          categorie: "SERVICES_EXPLOITATION",
          montantHTXOF: 1_000_000,
          tauxTVAPourcent: 18,
          tvaFactureeXOF: 180_000,
          secteurUtilisation: "USAGE_MIXTE",
          justificatifConforme: false,
        },
      ],
    };

    const resultat = optimiserDeductionsTVA(contexte);
    expect(resultat.totalTVADeductibleXOF).toBe(0);
    expect(resultat.tvaRecuperableSupplementairePotentielleXOF).toBe(180_000);
    expect(resultat.alertesControleFiscal.length).toBeGreaterThan(0);
  });
});
