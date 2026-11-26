import { describe, it, expect } from "vitest";
import {
  vérifierConformitéFacture,
  calculerLignesFacture,
  type DonnéesFacture,
  type LigneFacture,
} from "../src/lib/ohada/efacture-uemoa";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function factureValide(): DonnéesFacture {
  return {
    système: "SFE_SENEGAL",
    numéroFacture: "FAC-2024-001",
    dateFacture: "2024-01-15",
    vendeurNIF: "123456789",
    acheteurNIF: "987654321",
    montantHTXOF: 100_000,
    tauxTVAPourcent: 18,
    montantTVAXOF: 18_000,   // 100 000 * 18% = 18 000
    montantTTCXOF: 118_000,  // 100 000 + 18 000
  };
}

// ─── Test 1 : Facture cohérente → conforme ────────────────────────────────────

describe("e-Facture UEMOA", () => {
  it("1. Facture cohérente → conforme, score >= 80, 0 erreur, 3 écritures", () => {
    const résultat = vérifierConformitéFacture(factureValide());

    expect(résultat.conforme).toBe(true);
    expect(résultat.scoreConformité).toBeGreaterThanOrEqual(80);
    expect(résultat.erreurs).toHaveLength(0);
    expect(résultat.écrituressComptablesSYSCOHADA).toHaveLength(3);

    // Vérifier les comptes SYSCOHADA
    const comptes = résultat.écrituressComptablesSYSCOHADA.map((e) => e.compte);
    expect(comptes).toContain("411");
    expect(comptes).toContain("701");
    expect(comptes).toContain("443");

    // Vérifier les montants
    const débit411 = résultat.écrituressComptablesSYSCOHADA.find((e) => e.compte === "411")!;
    expect(débit411.débitXOF).toBe(118_000);

    const crédit701 = résultat.écrituressComptablesSYSCOHADA.find((e) => e.compte === "701")!;
    expect(crédit701.créditXOF).toBe(100_000);

    const crédit443 = résultat.écrituressComptablesSYSCOHADA.find((e) => e.compte === "443")!;
    expect(crédit443.créditXOF).toBe(18_000);
  });

  // ─── Test 2 : TVA incohérente → erreur détectée ───────────────────────────

  it("2. TVA incohérente → erreur détectée", () => {
    const facture: DonnéesFacture = {
      ...factureValide(),
      montantTVAXOF: 20_000, // 100 000 * 18% = 18 000, donc 20 000 est incohérent
    };
    const résultat = vérifierConformitéFacture(facture);

    expect(résultat.erreurs.length).toBeGreaterThan(0);
    expect(résultat.erreurs.some((e) => e.toLowerCase().includes("tva"))).toBe(
      true
    );
    expect(résultat.conforme).toBe(false);
  });

  // ─── Test 3 : NIF vendeur vide → erreur ──────────────────────────────────

  it("3. NIF vendeur vide → erreur NIF signalée", () => {
    const facture: DonnéesFacture = {
      ...factureValide(),
      vendeurNIF: "",
    };
    const résultat = vérifierConformitéFacture(facture);

    expect(résultat.erreurs.length).toBeGreaterThan(0);
    expect(
      résultat.erreurs.some((e) => e.toLowerCase().includes("nif"))
    ).toBe(true);
    expect(résultat.conforme).toBe(false);
  });

  // ─── Test 4 : MECeF Bénin sans NIM → avertissement ───────────────────────

  it("4. MECeF Bénin sans NIM marchand → avertissement généré", () => {
    const facture: DonnéesFacture = {
      ...factureValide(),
      système: "MECeF_BENIN",
      nimMarchand: undefined,
    };
    const résultat = vérifierConformitéFacture(facture);

    expect(résultat.avertissements.length).toBeGreaterThan(0);
    expect(
      résultat.avertissements.some((a) =>
        a.toLowerCase().includes("nim")
      )
    ).toBe(true);
  });

  // ─── Test 5 : calculerLignesFacture — somme correcte ─────────────────────

  it("5. calculerLignesFacture : somme correcte sur 2 lignes", () => {
    const lignes: LigneFacture[] = [
      {
        désignation: "Conseil comptable",
        quantité: 2,
        prixUnitaireHTXOF: 50_000,
        tauxTVAPourcent: 18,
        montantHTXOF: 100_000,
        montantTVAXOF: 18_000,
        montantTTCXOF: 118_000,
      },
      {
        désignation: "Formation SYSCOHADA",
        quantité: 1,
        prixUnitaireHTXOF: 200_000,
        tauxTVAPourcent: 18,
        montantHTXOF: 200_000,
        montantTVAXOF: 36_000,
        montantTTCXOF: 236_000,
      },
    ];

    const totaux = calculerLignesFacture(lignes);

    expect(totaux.totalHTXOF).toBe(300_000);
    expect(totaux.totalTVAXOF).toBe(54_000);
    expect(totaux.totalTTCXOF).toBe(354_000);
  });
});
