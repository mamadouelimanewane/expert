import { describe, expect, it } from "vitest";
import {
  générerLiasseSYSCOHADA,
  type DonnéesLiasse,
} from "@/lib/ohada/export-liasse-syscohada";

const liasseEquilibree: DonnéesLiasse = {
  raisonSociale: "TERANGA SERVICES SARL",
  nif: "0045128910",
  exercice: 2025,
  pays: "Sénégal",
  bilan: {
    actifImmobiliséNetXOF: 45_000_000,
    actifCirculantNetXOF: 30_000_000,
    trésorerieActifXOF: 15_000_000,
    totalActifXOF: 90_000_000,
    capitauxPropresXOF: 50_000_000,
    dettesMTLTXOF: 20_000_000,
    passifsCirculantsXOF: 18_000_000,
    trésoreriePassifXOF: 2_000_000,
    totalPassifXOF: 90_000_000,
  },
  compteDeRésultat: {
    chiffreAffairesXOF: 120_000_000,
    autresProduitsBrutXOF: 2_000_000,
    achatsConsoXOF: 60_000_000,
    autresChargesXOF: 12_000_000,
    chargesPersonnelXOF: 22_000_000,
    dotationsAmortissementsXOF: 6_000_000,
    résultatExploitationXOF: 22_000_000,
    chargesFinancièresXOF: 2_000_000,
    résultatFinancierXOF: -2_000_000,
    résultatAvantISXOF: 20_000_000,
    isXOF: 6_000_000,
    résultatNetXOF: 14_000_000,
  },
};

describe("Export Liasse Fiscale SYSCOHADA Révisé", () => {
  it("valide une liasse équilibrée avec scoreConformitéLiasse = 100", () => {
    const res = générerLiasseSYSCOHADA(liasseEquilibree, "EXCEL_DGI");
    expect(res.scoreConformitéLiasse).toBe(100);
    expect(res.validationCohérence.every((v) => v.ok)).toBe(true);
  });

  it("détecte un déséquilibre actif / passif", () => {
    const res = générerLiasseSYSCOHADA(
      {
        ...liasseEquilibree,
        bilan: { ...liasseEquilibree.bilan, totalPassifXOF: 85_000_000 },
      },
      "PDF_STANDARD"
    );
    expect(res.scoreConformitéLiasse).toBeLessThan(100);
    expect(res.validationCohérence.some((v) => !v.ok)).toBe(true);
  });

  it("calcule les ratios clés dont la marge nette avec 1 décimale", () => {
    const res = générerLiasseSYSCOHADA(liasseEquilibree, "JSON_API");
    expect(res.ratiosClésDérivés.length).toBeGreaterThanOrEqual(5);
    const margeNette = res.ratiosClésDérivés.find((r) =>
      r.libellé.toLowerCase().includes("marge nette")
    );
    expect(margeNette?.valeur).toContain("11.7");
  });

  it("génère au moins 8 lignes de bilan et 6 lignes de compte de résultat", () => {
    const res = générerLiasseSYSCOHADA(liasseEquilibree, "EXCEL_DGI");
    expect(res.bilanceNormalisé.length).toBeGreaterThanOrEqual(8);
    expect(res.cdrNormalisé.length).toBeGreaterThanOrEqual(6);
  });
});
