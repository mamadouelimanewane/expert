import { describe, it, expect } from "vitest";
import {
  analyserBalance,
  analyserSéquencePièces,
  réaliserRevisionComptable,
  type LigneBalance,
  type ÉcritureJournal,
} from "../src/lib/ohada/revision-comptable-ia";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const BALANCE_COMPTE_ATTENTE: LigneBalance[] = [
  {
    compte: "471100",
    libellé: "Virements internes en cours",
    soldeDebiteurXOF: 2_500_000,
    soldeCréditeurXOF: 0,
  },
  {
    compte: "601000",
    libellé: "Achats de marchandises",
    soldeDebiteurXOF: 15_000_000,
    soldeCréditeurXOF: 0,
  },
];

const BALANCE_CLIENT_CREDITEUR: LigneBalance[] = [
  {
    compte: "411100",
    libellé: "Clients — Sociétés nationales",
    soldeDebiteurXOF: 0,
    soldeCréditeurXOF: 1_200_000,
  },
  {
    compte: "601000",
    libellé: "Achats de marchandises",
    soldeDebiteurXOF: 8_000_000,
    soldeCréditeurXOF: 0,
  },
];

const BALANCE_PROPRE: LigneBalance[] = [
  {
    compte: "101000",
    libellé: "Capital social",
    soldeDebiteurXOF: 0,
    soldeCréditeurXOF: 50_000_000,
  },
  {
    compte: "411100",
    libellé: "Clients",
    soldeDebiteurXOF: 10_000_000,
    soldeCréditeurXOF: 0,
  },
  {
    compte: "401000",
    libellé: "Fournisseurs",
    soldeDebiteurXOF: 0,
    soldeCréditeurXOF: 5_000_000,
  },
  {
    compte: "706000",
    libellé: "Prestations de services",
    soldeDebiteurXOF: 0,
    soldeCréditeurXOF: 20_000_000,
  },
];

const ÉCRITURES_AVEC_TROU: ÉcritureJournal[] = [
  { numéro: 1, date: "2024-01-02", compte: "601000", libellé: "Achat matières", débitXOF: 100_000, créditXOF: 0 },
  { numéro: 2, date: "2024-01-03", compte: "401000", libellé: "Fournisseur X", débitXOF: 0, créditXOF: 100_000 },
  // numéro 3 manquant !
  { numéro: 4, date: "2024-01-05", compte: "701000", libellé: "Vente produits", débitXOF: 0, créditXOF: 500_000 },
  { numéro: 5, date: "2024-01-06", compte: "411000", libellé: "Client A", débitXOF: 500_000, créditXOF: 0 },
];

const ÉCRITURES_SANS_TROU: ÉcritureJournal[] = [
  { numéro: 1, date: "2024-01-02", compte: "601000", libellé: "Achat", débitXOF: 50_000, créditXOF: 0 },
  { numéro: 2, date: "2024-01-03", compte: "401000", libellé: "Fournisseur", débitXOF: 0, créditXOF: 50_000 },
  { numéro: 3, date: "2024-01-04", compte: "701000", libellé: "Vente", débitXOF: 0, créditXOF: 200_000 },
];

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Révision Comptable Assistée par IA — Contrôle des Comptes", () => {
  it("1. Balance avec compte 471 non soldé → anomalie COMPTE_ATTENTE_NON_SOLDE détectée", () => {
    const anomalies = analyserBalance(BALANCE_COMPTE_ATTENTE);
    const attenteAnomalies = anomalies.filter(
      (a) => a.type === "COMPTE_ATTENTE_NON_SOLDE"
    );
    expect(attenteAnomalies).toHaveLength(1);
    expect(attenteAnomalies[0].compte).toBe("471100");
    expect(attenteAnomalies[0].montantXOF).toBe(2_500_000);
    expect(attenteAnomalies[0].risque).toBe("ÉLEVÉ");
  });

  it("2. Balance avec compte 411 créditeur → CLIENT_CREDITEUR détectée", () => {
    const anomalies = analyserBalance(BALANCE_CLIENT_CREDITEUR);
    const clientCrediteur = anomalies.filter(
      (a) => a.type === "CLIENT_CREDITEUR"
    );
    expect(clientCrediteur).toHaveLength(1);
    expect(clientCrediteur[0].compte).toBe("411100");
    expect(clientCrediteur[0].montantXOF).toBe(1_200_000);
    expect(clientCrediteur[0].risque).toBe("MOYEN");
  });

  it("3. Séquence d'écritures avec trou → RUPTURE_SEQUENCE_PIECES détectée", () => {
    const anomalies = analyserSéquencePièces(ÉCRITURES_AVEC_TROU);
    const ruptures = anomalies.filter(
      (a) => a.type === "RUPTURE_SEQUENCE_PIECES"
    );
    expect(ruptures).toHaveLength(1);
    expect(ruptures[0].montantXOF).toBe(0);
    expect(ruptures[0].risque).toBe("MOYEN");
    expect(ruptures[0].description).toContain("3");
  });

  it("4. Balance propre → scoreQualitéComptable = 100", () => {
    const résultat = réaliserRevisionComptable(BALANCE_PROPRE, ÉCRITURES_SANS_TROU);
    expect(résultat.anomalies).toHaveLength(0);
    expect(résultat.scoreQualitéComptable).toBe(100);
  });

  it("5. réaliserRevisionComptable : résumé contient bien les compteurs par risque", () => {
    const résultat = réaliserRevisionComptable(
      [...BALANCE_COMPTE_ATTENTE, ...BALANCE_CLIENT_CREDITEUR],
      ÉCRITURES_AVEC_TROU
    );
    // Il doit y avoir au moins une anomalie ÉLEVÉE (compte 471) et une MOYEN (client créditeur + rupture séquence)
    expect(résultat.résumé.élevé).toBeGreaterThanOrEqual(1);
    expect(résultat.résumé.moyen).toBeGreaterThanOrEqual(2);
    expect(résultat.résumé.critique).toBeGreaterThanOrEqual(0);
    expect(résultat.résumé.faible).toBeGreaterThanOrEqual(0);
    // La somme des compteurs doit être égale au nombre total d'anomalies
    const total =
      résultat.résumé.critique +
      résultat.résumé.élevé +
      résultat.résumé.moyen +
      résultat.résumé.faible;
    expect(total).toBe(résultat.anomalies.length);
    // Les feuilles de travail doivent être au nombre de 3
    expect(résultat.feuillesTravail).toHaveLength(3);
    // Le score doit être inférieur à 100 car il y a des anomalies
    expect(résultat.scoreQualitéComptable).toBeLessThan(100);
  });

  it("6. detecterDoublonsFactures : identifie les écritures de tiers redondantes", () => {
    const ecrituresDoublons: ÉcritureJournal[] = [
      { numéro: 1, date: "2026-10-01", compte: "401100", libellé: "Facture F1", débitXOF: 0, créditXOF: 2_500_000 },
      { numéro: 2, date: "2026-10-04", compte: "401100", libellé: "Facture F1 Bis (Doublon)", débitXOF: 0, créditXOF: 2_500_000 },
    ];
    const res = réaliserRevisionComptable([], ecrituresDoublons);
    const anomalieDoublon = res.anomalies.find((a) => a.type === "DOUBLON_FACTURE");
    expect(anomalieDoublon).toBeDefined();
    expect(anomalieDoublon?.montantXOF).toBe(2_500_000);
    expect(anomalieDoublon?.risque).toBe("ÉLEVÉ");
  });
});
