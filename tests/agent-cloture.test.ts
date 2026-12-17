import { describe, expect, it } from "vitest";
import { analyserCloture, dotationDuMois, moisPrecedents, type LigneJournal } from "@/lib/agents/cloture";

const ligne = (date: string, montant: number, debit: string, credit: string, status = "APPROVED"): LigneJournal => ({
  date, montant, debitCompte: debit, debitIntitule: `Compte ${debit}`, creditCompte: credit, creditIntitule: `Compte ${credit}`, status,
});

describe("agent de clôture", () => {
  it("liste les mois précédents", () => {
    expect(moisPrecedents("2026-02", 3)).toEqual(["2025-11", "2025-12", "2026-01"]);
  });

  it("propose une charge à payer pour un loyer récurrent absent", () => {
    const lignes = ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].map((m) => ligne(`${m}-05`, 300_000, "622200", "521000"));
    lignes.push(ligne("2026-11-10", 50_000, "605000", "521000", "PENDING"));
    const r = analyserCloture({ periode: "2026-11", lignes, immobilisations: [], piecesAReclamer: 0, demandesOuvertes: 0, declarationsEnAttente: [], periodeVerrouillee: false });
    const cap = r.propositions.find((p) => p.type === "CHARGE_A_PAYER");
    expect(cap?.debitCompte).toBe("622200");
    expect(cap?.creditCompte).toBe("408100");
    expect(cap?.montant).toBe(300_000);
    expect(r.controles.find((c) => c.id === "validation")?.etat).toBe("a_faire");
  });

  it("détecte un écart significatif", () => {
    const lignes = ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"].map((m) => ligne(`${m}-05`, 200_000, "624100", "521000"));
    lignes.push(ligne("2026-11-05", 900_000, "624100", "521000"));
    const r = analyserCloture({ periode: "2026-11", lignes, immobilisations: [], piecesAReclamer: 0, demandesOuvertes: 0, declarationsEnAttente: [], periodeVerrouillee: true });
    expect(r.ecarts[0]?.compte).toBe("624100");
    expect(r.ecarts[0]?.ecartPct).toBe(350);
  });

  it("calcule la dotation linéaire mensuelle et ignore les biens amortis", () => {
    const d = dotationDuMois([
      { libelle: "Véhicule", valeur: 12_000_000, residuelle: 0, dureeAnnees: 5, miseEnService: "2025-01-15", methode: "LINEAIRE" },
      { libelle: "Vieux PC", valeur: 600_000, residuelle: 0, dureeAnnees: 1, miseEnService: "2020-01-01", methode: "LINEAIRE" },
    ], "2026-11");
    expect(d).toEqual({ montant: 200_000, biens: 1 });
  });
});
