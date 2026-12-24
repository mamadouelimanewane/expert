import { describe, expect, it } from "vitest";
import { appliquerModele, entreeDepuisPiece, lignesGuidees, modeleDepuisLignes, ventilerTVA } from "@/lib/compta/saisie-guidee";
import { controlerEcriture } from "@/lib/compta/journal";

const equilibre = (l: { debit: number; credit: number }[]) => Math.round(l.reduce((s, x) => s + x.debit - x.credit, 0) * 100);

describe("saisie guidée", () => {
  it("ventile la TVA", () => {
    expect(ventilerTVA(118000, 18, false)).toEqual({ ht: 100000, tva: 18000, ttc: 118000 });
    expect(ventilerTVA(100000, 18, true)).toEqual({ ht: 100000, tva: 18000, ttc: 118000 });
  });
  it("produit des écritures équilibrées et valides pour chaque cas", () => {
    for (const type of ["ACHAT", "VENTE", "REGLEMENT_CLIENT", "REGLEMENT_FOURNISSEUR", "DEPENSE_CAISSE"] as const) {
      const l = lignesGuidees({ type, libelle: "Test", montant: 123457, tiers: { id: "t", compteCollectif: type.includes("CLIENT") || type === "VENTE" ? "411100" : "401100" } });
      expect(equilibre(l)).toBe(0);
      expect(controlerEcriture({ date: "2027-01-10", libelle: "Test", journal: "OD", lignes: l }, [], ["OD"])).toEqual([]);
    }
    const achat = lignesGuidees({ type: "ACHAT", libelle: "Fact", montant: 118000, compteGestion: "604000" });
    expect(achat.map((x) => [x.compte, x.debit, x.credit])).toEqual([["604000", 100000, 0], ["445200", 18000, 0], ["401100", 0, 118000]]);
  });
  it("modèles : parts, fixe et arrondi", () => {
    const m = modeleDepuisLignes([{ compte: "622000", debit: 300000, credit: 0 }, { compte: "401100", debit: 0, credit: 300000 }]);
    const l = appliquerModele(m, 333333.33);
    expect(equilibre(l)).toBe(0);
    expect(l[0].debit).toBe(333333.33);
  });
  it("pièce lue → entrée d'achat", () => {
    const r = entreeDepuisPiece({ supplier: "Sonatel", invoiceNumber: "F12", date: "2027-01-05", totalHT: 100000, tva: 18000, totalTTC: 118000 }, "achat");
    expect(r.entree).toMatchObject({ type: "ACHAT", montant: 118000, tauxTVA: 18 });
    expect(r.piece).toBe("F12");
  });
});
