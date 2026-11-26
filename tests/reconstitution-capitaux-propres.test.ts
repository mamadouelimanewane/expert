import { describe, it, expect } from "vitest";
import {
  auditerEtReconstituerCapitauxPropres,
  calculerCapitauxPropres,
  type StructureHautBilanInput,
} from "../src/lib/ohada/reconstitution-capitaux-propres";

describe("Moteur de Reconstitution des Capitaux Propres & Procédure d'Alerte (AUSCGIE Art. 664 / 371)", () => {
  const structureSAEnPertes: StructureHautBilanInput = {
    formeJuridique: "SA_AVEC_CONSEIL",
    capitalSocialXOF: 50_000_000,
    primesEmissionXOF: 0,
    reservesLegaleEtStatutaireXOF: 5_000_000,
    autresReservesXOF: 2_000_000,
    reportANouveauSoldeXOF: -25_000_000, // Pertes antérieures
    resultatNetExerciceXOF: -15_000_000, // Perte exercice
    provisionsReglementeesXOF: 0,
    comptesCourantsAssociesBloquablesXOF: 30_000_000,
    valeurNetteComptableImmobilisationsXOF: 40_000_000,
    valeurVenaleEstimeeImmobilisationsXOF: 65_000_000, // 25M de plus-value latente
    dateApprobationComptesAGO: "2025-06-15",
    dateClotureExerciceConstate: "2024-12-31",
  };

  it("calcule exactement les capitaux propres et détecte la situation d'alerte", () => {
    // 50M + 5M + 2M - 25M - 15M = 17M
    const cp = calculerCapitauxPropres(structureSAEnPertes);
    expect(cp).toBe(17_000_000);

    const bilan = auditerEtReconstituerCapitauxPropres(structureSAEnPertes);
    const diag = bilan.diagnostic;

    expect(diag.capitauxPropresActuelsXOF).toBe(17_000_000);
    expect(diag.seuilLegalMoitieCapitalXOF).toBe(25_000_000); // 50M / 2
    expect(diag.situationAlerteDeclenchee).toBe(true);
    expect(diag.deficitPourAtteindreMoitieCapitalXOF).toBe(8_000_000); // 25M - 17M
    expect(diag.statutProcedure).toBe("ALERTE_AGE_4_MOIS");
    expect(diag.articleApplicableAUSCGIE).toContain("664");
  });

  it("calcule les délais impératifs légaux (4 mois AGO et 2 exercices)", () => {
    const bilan = auditerEtReconstituerCapitauxPropres(structureSAEnPertes);
    const diag = bilan.diagnostic;

    // AGO = 15 juin 2025 -> AGE max 15 octobre 2025 (+4 mois)
    expect(diag.delaiLimiteConvocationAGE).toBe("2025-10-15");

    // Clôture constatée = 2024-12-31 -> 2 exercices = fin 2026
    expect(diag.delaiLimiteRegularisation2Ans).toBe("2026-12-31");
  });

  it("gère l'alerte pour les SARL avec l'Article 371 AUSCGIE", () => {
    const sarl: StructureHautBilanInput = {
      ...structureSAEnPertes,
      formeJuridique: "SARL",
      capitalSocialXOF: 10_000_000,
      reservesLegaleEtStatutaireXOF: 0,
      autresReservesXOF: 0,
      reportANouveauSoldeXOF: -7_000_000,
      resultatNetExerciceXOF: -2_000_000,
    };
    const bilan = auditerEtReconstituerCapitauxPropres(sarl);
    expect(bilan.diagnostic.articleApplicableAUSCGIE).toContain("371");
    expect(bilan.diagnostic.situationAlerteDeclenchee).toBe(true);
  });

  it("simule les 4 scénarios de restructuration financière et vérifie le rétablissement du ratio >= 50%", () => {
    const bilan = auditerEtReconstituerCapitauxPropres(structureSAEnPertes);
    const sc = bilan.scenarios;

    // 1. Augmentation de capital
    expect(sc.augmentationCapitalNumeraire.estConformeSeuil50Pct).toBe(true);
    expect(sc.augmentationCapitalNumeraire.nouveauxCapitauxPropresXOF).toBeGreaterThan(25_000_000);

    // 2. Coup d'accordéon
    expect(sc.coupDaccordeon.estConformeSeuil50Pct).toBe(true);
    expect(sc.coupDaccordeon.impactsComptablesSYSCOHADA.length).toBeGreaterThanOrEqual(4);

    // 3. Abandon de compte courant d'associé avec retour à meilleure fortune
    expect(sc.abandonCompteCourantAssocie.estConformeSeuil50Pct).toBe(true);
    expect(sc.abandonCompteCourantAssocie.impactsComptablesSYSCOHADA.some((e) => e.compte === "841")).toBe(true);

    // 4. Réévaluation libre d'actifs
    expect(sc.reevaluationLibreImmobilisations.estConformeSeuil50Pct).toBe(true);
    expect(sc.reevaluationLibreImmobilisations.nouveauxCapitauxPropresXOF).toBe(17_000_000 + 25_000_000);
  });

  it("génère des projets de résolutions d'AGE complets et les sanctions pénales", () => {
    const bilan = auditerEtReconstituerCapitauxPropres(structureSAEnPertes);
    expect(bilan.projetsResolutionsAGE.length).toBe(3);
    expect(bilan.projetsResolutionsAGE[0].texteResolution).toContain("ne pas prononcer la dissolution anticipée");
    expect(bilan.diagnostic.sanctionsEtRisquesPenaux.some((s) => s.includes("Art. 890"))).toBe(true);
  });
});
