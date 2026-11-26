import { describe, it, expect } from "vitest";
import {
  genererPlaquetteAnnuelle,
  calculerRatiosFinanciers,
  type ClientPlaquetteInput,
  type DonneesExerciceComptable,
  type BilanStructureSYSCOHADA,
} from "../src/lib/ohada/plaquette-annuelle-comptes";

describe("Moteur de Plaquette Annuelle des Comptes & Rapport de Gestion (SYSCOHADA Révisé)", () => {
  const donneesN: DonneesExerciceComptable = {
    annee: 2024,
    chiffreAffairesXOF: 500_000_000,
    achatsConsommesXOF: 200_000_000,
    margeBruteXOF: 300_000_000,
    servicesExterieursXOF: 100_000_000,
    valeurAjouteeXOF: 200_000_000,
    chargesPersonnelXOF: 120_000_000,
    excedentBrutExploitationEBE_XOF: 80_000_000,
    dotationsAmortissementsProvisionsXOF: 25_000_000,
    resultatExploitationXOF: 55_000_000,
    produitsFinanciersXOF: 2_000_000,
    chargesFinancieresXOF: 10_000_000,
    resultatFinancierXOF: -8_000_000,
    resultatActivitesOrdinairesRAO_XOF: 47_000_000,
    resultatHorsActivitesOrdinairesHAO_XOF: 0,
    impotSurResultatXOF: 12_000_000,
    resultatNetXOF: 35_000_000,
    capaciteAutofinancementCAF_XOF: 60_000_000,
  };

  const bilanN: BilanStructureSYSCOHADA = {
    actifImmobiliseNetXOF: 150_000_000,
    stocksNetXOF: 40_000_000,
    creancesClientsNetXOF: 70_000_000,
    autresCreancesNetXOF: 10_000_000,
    tresorerieActifXOF: 35_000_000,
    totalActifXOF: 305_000_000,

    capitauxPropresXOF: 160_000_000,
    dettesFinancieresStablesXOF: 40_000_000,
    dettesFournisseursXOF: 65_000_000,
    dettesFiscalesSocialesXOF: 35_000_000,
    tresoreriePassifXOF: 5_000_000,
    totalPassifXOF: 305_000_000,
  };

  it("calcule avec exactitude les marges et les soldes du bilan", () => {
    const ratios = calculerRatiosFinanciers(donneesN, bilanN);

    // Marge EBE : 80M / 500M = 16%
    expect(ratios.margeEbePct).toBe(16);

    // Marge nette : 35M / 500M = 7%
    expect(ratios.margeNettePct).toBe(7);

    // FRNG = (160M + 40M) - 150M = 50M
    expect(ratios.frngXOF).toBe(50_000_000);

    // BFR = (40M + 70M + 10M) - (65M + 35M) = 120M - 100M = 20M
    expect(ratios.bfrXOF).toBe(20_000_000);

    // Trésorerie Nette = FRNG - BFR = 50M - 20M = 30M
    // ou Trésorerie Actif - Trésorerie Passif = 35M - 5M = 30M
    expect(ratios.tresorerieNetteXOF).toBe(30_000_000);

    // Autonomie financière : 160M / 305M = 52.46%
    expect(ratios.autonomieFinancierePct).toBeCloseTo(52.46, 1);
  });

  it("génère une plaquette complète avec analyse pluriannuelle et attestation", () => {
    const input: ClientPlaquetteInput = {
      raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE",
      formeJuridique: "SA avec Conseil",
      nif: "CI-0012345678",
      rccm: "CI-ABJ-2020-B-1234",
      pays: "Côte d'Ivoire",
      ville: "Abidjan",
      secteurActivite: "Agro-industrie & Transformation",
      nomCabinetExpert: "CABINET EXPERT OHADA 360",
      nomExpertSignataire: "Dr. Mamadou Ewane",
      numeroOrdreExpert: "ONECCA-CI N° 458",
      dateAttestation: "2025-04-15",
      historique3Ans: [
        { ...donneesN, annee: 2022, chiffreAffairesXOF: 400_000_000, resultatNetXOF: 25_000_000 },
        { ...donneesN, annee: 2023, chiffreAffairesXOF: 450_000_000, resultatNetXOF: 30_000_000 },
        donneesN,
      ],
      bilanActuel: bilanN,
      bilanNMoins1: { ...bilanN, totalActifXOF: 280_000_000 },
    };

    const plaquette = genererPlaquetteAnnuelle(input);

    expect(plaquette.exerciceCloture).toBe(2024);
    // Évolution CA : (500M - 450M) / 450M = +11.11%
    expect(plaquette.evolutionCA_N_vs_NMoins1_Pct).toBe(11.11);
    // Attestation conforme
    expect(plaquette.texteAttestationExpertComptable).toContain("ISRE 2400");
    expect(plaquette.texteAttestationExpertComptable).toContain("SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE");
    // Points forts détectés
    expect(plaquette.pointsFortsManageriaux.length).toBeGreaterThan(0);
  });
});
