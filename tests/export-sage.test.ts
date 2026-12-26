import { describe, expect, it } from "vitest";
import { COLONNES_SAGE, encoderAnsi, lignesSage, texteSage, typeJournalSage } from "@/lib/compta/export-sage";

const D = (s: string) => new Date(`${s}T00:00:00Z`);
const ecritures = [
  { id: "e2", journal: "VT", numero: 2, date: D("2026-03-05"), piece: "FA0002", libelle: "Vente", statut: "VALIDEE" },
  { id: "e1", journal: "AC", numero: 1, date: D("2026-03-04"), piece: null, libelle: "Achat\tfournitures", statut: "VALIDEE" },
];
const lignes = [
  { ecritureId: "e2", compte: "411100", libelle: "Vente client Diop", debit: 1180000, credit: 0, tiersId: "t1", echeance: D("2026-04-04"), lettrage: "AB" },
  { ecritureId: "e2", compte: "701100", libelle: "", debit: 0, credit: 1000000 },
  { ecritureId: "e2", compte: "443100", libelle: "TVA", debit: 0, credit: 180000 },
  { ecritureId: "e1", compte: "605", libelle: "Fournitures", debit: 50000.5, credit: 0 },
  { ecritureId: "e1", compte: "571100", libelle: "Fournitures", debit: 0, credit: 50000.5 },
];

describe("export Sage 100 (format paramétrable)", () => {
  it("produit une ligne par ligne d'écriture, triée par journal et date, aux colonnes attendues", () => {
    const l = lignesSage(ecritures, lignes, new Map([["t1", "CDIOP"]]));
    expect(l).toHaveLength(5);
    expect(l[0]).toEqual(["AC", "040326", "AC1", "", "605", "", "Fournitures", "", "50000,50", "", ""]);
    expect(l[2]).toEqual(["VT", "050326", "FA0002", "FA0002", "411100", "CDIOP", "Vente client Diop", "040426", "1180000,00", "", "AB"]);
    expect(l[3][6]).toBe("Vente");
    expect(l.every((x) => x.length === COLONNES_SAGE.length)).toBe(true);
  });
  it("respecte la longueur des comptes et le format de date choisis", () => {
    const l = lignesSage(ecritures, lignes, new Map(), { formatDate: "JJ/MM/AAAA", longueurCompte: 6 });
    expect(l[0][1]).toBe("04/03/2026");
    expect(l[0][4]).toBe("605000");
  });
  it("écrit un texte tabulé CRLF encodé en Windows-1252", () => {
    const t = texteSage([["AC", "Écriture €"]], ["Code journal", "Libellé"]);
    expect(t).toBe("Code journal\tLibellé\r\nAC\tÉcriture €\r\n");
    const b = encoderAnsi("Éé€ œ✓");
    expect([...b]).toEqual([0xc9, 0xe9, 0x80, 0x20, 0x9c, 0x3f]);
  });
  it("déduit le type de journal Sage", () => {
    expect(typeJournalSage("AC", "Achats")).toBe("Achats");
    expect(typeJournalSage("BQ1", "Banque CBAO")).toBe("Trésorerie");
    expect(typeJournalSage("OD", "Opérations diverses")).toBe("Général");
  });
});
