import { describe, expect, it } from "vitest";
import { balanceAuxiliaire, balanceSixColonnes, centralisateur, editionJournaux, grandLivre } from "@/lib/compta/editions";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const ecritures = [
  { id: "an", journal: "AN", numero: 1, date: d("2027-01-01"), piece: null, libelle: "AN", origine: "A_NOUVEAUX" },
  { id: "v1", journal: "VE", numero: 1, date: d("2027-01-10"), piece: "F1", libelle: "Vente", origine: "SAISIE" },
  { id: "b1", journal: "BQ", numero: 1, date: d("2027-02-02"), piece: null, libelle: "Encaissement", origine: "SAISIE" },
];
const lignes = [
  { ecritureId: "an", compte: "521100", libelle: "AN", debit: 1000, credit: 0, date: d("2027-01-01") }, { ecritureId: "an", compte: "101000", libelle: "AN", debit: 0, credit: 1000, date: d("2027-01-01") },
  { ecritureId: "v1", compte: "411100", libelle: "V", debit: 118, credit: 0, date: d("2027-01-10"), tiersId: "t" }, { ecritureId: "v1", compte: "701100", libelle: "V", debit: 0, credit: 100, date: d("2027-01-10") }, { ecritureId: "v1", compte: "443100", libelle: "V", debit: 0, credit: 18, date: d("2027-01-10") },
  { ecritureId: "b1", compte: "521100", libelle: "E", debit: 118, credit: 0, date: d("2027-02-02") }, { ecritureId: "b1", compte: "411100", libelle: "E", debit: 0, credit: 118, date: d("2027-02-02"), tiersId: "t" },
];
describe("éditions légales", () => {
  it("journaux et centralisateur équilibrés", () => {
    const j = editionJournaux(ecritures, lignes);
    expect(j.map((x) => [x.journal, x.debit, x.credit])).toEqual([["AN", 1000, 1000], ["BQ", 118, 118], ["VE", 118, 118]]);
    expect(centralisateur(ecritures, lignes)).toHaveLength(3);
  });
  it("grand livre avec solde progressif", () => {
    const g = grandLivre(ecritures, lignes).find((c) => c.compte === "521100")!;
    expect(g.mouvements.map((m) => m.solde)).toEqual([1000, 1118]);
  });
  it("balance à six colonnes équilibrée", () => {
    const b = balanceSixColonnes(ecritures, lignes);
    expect(b.total.ouvertureDebit).toBe(b.total.ouvertureCredit);
    expect(b.total.mouvementDebit).toBe(b.total.mouvementCredit);
    expect(b.total.soldeDebit).toBe(b.total.soldeCredit);
    expect(b.classes.find((c) => c.classe === "5")!.lignes[0]).toMatchObject({ ouvertureDebit: 1000, mouvementDebit: 118, soldeDebit: 1118 });
  });
  it("balance auxiliaire", () => {
    expect(balanceAuxiliaire(lignes, [{ id: "t", code: "C0001", nom: "X", compteCollectif: "411100", type: "CLIENT" }])[0]).toMatchObject({ debit: 118, credit: 118, soldeDebit: 0 });
  });
});
