import { describe, it, expect } from "vitest";
import {
  auditerRemunerationsDirigeants,
  type ContexteSocieteAudit,
} from "../src/lib/ohada/audit-remunerations-dirigeants";

const CONTEXTE_CONFORME: ContexteSocieteAudit = {
  formeJuridique: "SA_AVEC_DG",
  pays: "Sénégal",
  chiffreAffairesAnnuelXOF: 500_000_000,
  masseSalarialeGlobaleXOF: 120_000_000,
  resultatNetAnnuelXOF: 45_000_000,
  dividendesDistribuesXOF: 15_000_000,
  dirigeants: [
    {
      nomDirigeant: "Cheikh Tidiane BA",
      qualite: "DIRECTEUR_GENERAL_SA",
      salaireFixeAnnuelXOF: 24_000_000,
      partVariableXOF: 5_000_000,
      avantagesEnNatureEstimesXOF: 4_000_000, // < 25% du fixe (6M)
      indemnitesFonctionJetonsPresenceXOF: 2_000_000,
      fraisMissionDeplacementDeclaresXOF: 6_000_000,
      primesExceptionnellesXOF: 0,
    },
  ],
};

const CONTEXTE_ATYPIQUE: ContexteSocieteAudit = {
  formeJuridique: "SARL",
  pays: "Côte d'Ivoire",
  chiffreAffairesAnnuelXOF: 100_000_000,
  masseSalarialeGlobaleXOF: 40_000_000,
  resultatNetAnnuelXOF: 5_000_000,
  dividendesDistribuesXOF: 0,
  dirigeants: [
    {
      nomDirigeant: "Gérant Associé Principal",
      qualite: "GERANT",
      salaireFixeAnnuelXOF: 30_000_000, // 30% du CA !
      partVariableXOF: 10_000_000,
      avantagesEnNatureEstimesXOF: 15_000_000, // dépassement large de 25%
      indemnitesFonctionJetonsPresenceXOF: 5_000_000,
      fraisMissionDeplacementDeclaresXOF: 20_000_000, // > 15M sans état
      primesExceptionnellesXOF: 12_000_000, // > 10M sans AG
    },
  ],
};

describe("Audit Forensique des Rémunérations des Dirigeants OHADA", () => {
  it("1. valide une rémunération raisonnable avec avis favorable et score élevé", () => {
    const res = auditerRemunerationsDirigeants(CONTEXTE_CONFORME);
    expect(res.avisGlobalCAC).toBe("FAVORABLE");
    expect(res.scoreTransparenceGouvernance).toBeGreaterThanOrEqual(90);
    expect(res.constats).toHaveLength(0);
    expect(res.partRemunerationSurCA_pct).toBeLessThan(10);
  });

  it("2. détecte la rémunération disproportionnée par rapport au Chiffre d'Affaires (> 15%)", () => {
    const res = auditerRemunerationsDirigeants(CONTEXTE_ATYPIQUE);
    const constat = res.constats.find((c) => c.code === "OHADA-REM-EXCESSIVE");
    expect(constat).toBeDefined();
    expect(constat?.statut).toBe("NON_CONFORME_RISQUE_ABUS");
    expect(constat?.referenceLegaleOHADA_CGI).toContain("AUSCGIE");
  });

  it("3. calcule le montant potentiel de réintégration fiscale sur les avantages en nature", () => {
    const res = auditerRemunerationsDirigeants(CONTEXTE_ATYPIQUE);
    const constatAvantages = res.constats.find((c) => c.code === "CGI-AVANTAGES-NATURE");
    expect(constatAvantages).toBeDefined();
    // 15M - (25% de 30M = 7.5M) = 7.5M
    expect(constatAvantages?.montantEnJeuXOF).toBe(7_500_000);
    expect(res.montantTotalReintegrationsFiscalesPotentiellesXOF).toBeGreaterThanOrEqual(7_500_000);
  });

  it("4. classe le dossier en ALERTE_ABUS_DE_BIENS_SOCIAUX en présence de multiples infractions", () => {
    const res = auditerRemunerationsDirigeants(CONTEXTE_ATYPIQUE);
    expect(res.avisGlobalCAC).toBe("ALERTE_ABUS_DE_BIENS_SOCIAUX");
    expect(res.scoreTransparenceGouvernance).toBeLessThan(50);
    expect(res.feuilleTravailAudit.diligencesEffectuees.length).toBeGreaterThanOrEqual(3);
  });
});
