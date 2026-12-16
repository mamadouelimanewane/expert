import { describe, expect, it } from "vitest";
import { detecterColonnes, detecterOperateur, lireReleve, proposerEcritures } from "@/lib/mobile-money/releve";

describe("relevé mobile money — lecture", () => {
  it("reconnaît un export Wave (montant signé, frais)", () => {
    const entete = ["Date", "Transaction ID", "Type", "Counterparty name", "Counterparty mobile", "Amount", "Fee", "Balance"];
    expect(detecterOperateur(entete, "wave_export.csv")).toBe("WAVE");
    const c = detecterColonnes(entete)!;
    const { transactions, rejets } = lireReleve([
      ["05/12/2026", "T_1", "Paiement reçu", "Awa Ndiaye", "771234567", "25 000", "0", "125 000"],
      ["06/12/2026", "T_2", "Paiement marchand", "SENELEC", "", "-18 500", "185", "106 315"],
      ["07/12/2026", "T_3", "Retrait", "Agent Plateau", "", "-50 000", "500", "55 815"],
      ["xx", "T_4", "Paiement", "?", "", "-1 000", "", ""],
    ], c);
    expect(rejets).toHaveLength(1);
    expect(transactions.map((t) => [t.reference, t.sens, t.montant, t.frais])).toEqual([
      ["T_1", "IN", 25000, 0],
      ["T_2", "OUT", 18500, 185],
      ["T_3", "OUT", 50000, 500],
    ]);
  });

  it("reconnaît un relevé à colonnes Débit / Crédit", () => {
    const c = detecterColonnes(["Date opération", "Référence", "Libellé", "Débit", "Crédit"])!;
    const { transactions } = lireReleve([["2026-12-02", "OM1", "Transfert reçu de Fall", "", "10000"], ["2026-12-03", "OM2", "Achat crédit", "2000", ""]], c);
    expect(transactions.map((t) => [t.sens, t.montant])).toEqual([["IN", 10000], ["OUT", 2000]]);
  });

  it("refuse un fichier sans date ni montant", () => {
    expect(detecterColonnes(["Nom", "Téléphone"])).toBeNull();
  });
});

describe("relevé mobile money — écritures proposées", () => {
  const t = (o: Partial<Parameters<typeof proposerEcritures>[0]>) => ({ ligne: 2, date: "2026-12-05", reference: "R1", libelle: "", contrepartie: "", sens: "OUT" as const, montant: 10000, frais: 0, ...o });

  it("encaissement : vente présumée, à confirmer", () => {
    const [e] = proposerEcritures(t({ sens: "IN", libelle: "Paiement reçu" }), "WAVE");
    expect([e.debit.numero, e.credit.numero]).toEqual(["582100", "701100"]);
    expect(e.justification).toMatch(/à confirmer/);
  });

  it("fournisseur reconnu : bonne charge, pièce à réclamer", () => {
    const [e, frais] = proposerEcritures(t({ libelle: "Paiement marchand", contrepartie: "SENELEC", frais: 185 }), "ORANGE_MONEY");
    expect([e.debit.numero, e.credit.numero]).toEqual(["605100", "582200"]);
    expect(e.pieceAttendue).toBe(true);
    expect([frais.debit.numero, frais.montant]).toEqual(["631800", 185]);
  });

  it("paiement inconnu : compte d'attente, pièce à réclamer", () => {
    const [e] = proposerEcritures(t({ libelle: "Paiement", contrepartie: "Boutique Fall" }), "WAVE");
    expect(e.debit.numero).toBe("471000");
    expect(e.pieceAttendue).toBe(true);
  });

  it("retrait : virement de fonds, ni charge ni pièce", () => {
    const [e] = proposerEcritures(t({ libelle: "Retrait", contrepartie: "Agent Plateau" }), "WAVE");
    expect([e.debit.numero, e.credit.numero, e.pieceAttendue]).toEqual(["585100", "582100", false]);
  });
});

describe("relevé mobile money — mots ambigus", () => {
  it("lit « Achat crédit » comme une sortie et « Paiement reçu » comme une entrée", () => {
    const c = detecterColonnes(["Date", "Référence", "Type", "Montant"])!;
    const { transactions } = lireReleve([["01/12/2026", "A", "Achat crédit téléphonique", "2000"], ["02/12/2026", "B", "Paiement reçu", "5000"]], c);
    expect(transactions.map((t) => t.sens)).toEqual(["OUT", "IN"]);
  });
});

describe("relevé mobile money — libellé", () => {
  it("garde le type d'opération tel qu'écrit quand il n'y a pas de libellé", () => {
    const c = detecterColonnes(["Date", "Transaction ID", "Type", "Amount"])!;
    expect(lireReleve([["05/12/2026", "T1", "Paiement reçu", "25000"]], c).transactions[0].libelle).toBe("Paiement reçu");
  });
});
