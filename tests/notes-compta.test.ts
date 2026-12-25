import { describe, expect, it } from "vitest";
import { consolider, controlesLiasse, notesAnnexes } from "@/lib/compta/notes";

const d = (s: string) => new Date(`${s}T12:00:00Z`);
const ecritures = [{ id: "an", journal: "AN", numero: 1, date: d("2027-01-01"), piece: null, libelle: "AN", origine: "A_NOUVEAUX" }, { id: "e1", journal: "OD", numero: 1, date: d("2027-05-01"), piece: null, libelle: "Achat", origine: "SAISIE" }];
const lignes = [
  { ecritureId: "an", compte: "245000", libelle: "", debit: 10_000_000, credit: 0, date: d("2027-01-01") }, { ecritureId: "an", compte: "284500", libelle: "", debit: 0, credit: 2_000_000, date: d("2027-01-01") }, { ecritureId: "an", compte: "101000", libelle: "", debit: 0, credit: 8_000_000, date: d("2027-01-01") },
  { ecritureId: "e1", compte: "244000", libelle: "", debit: 1_000_000, credit: 0, date: d("2027-05-01") }, { ecritureId: "e1", compte: "401100", libelle: "", debit: 0, credit: 1_000_000, date: d("2027-05-01"), tiersId: "f", echeance: d("2027-06-01") },
];
describe("notes annexes et contrôles", () => {
  it("mouvements des immobilisations et échéances", () => {
    const n = notesAnnexes(ecritures, lignes, d("2027-12-31"));
    expect(n.immobilisations.find((x) => x.compte === "245")).toMatchObject({ debut: 10_000_000, fin: 10_000_000 });
    expect(n.immobilisations.find((x) => x.compte === "244")).toMatchObject({ augmentations: 1_000_000, fin: 1_000_000 });
    expect(n.amortissements[0]).toMatchObject({ compte: "284", debut: 2_000_000 });
    expect(n.echeances.dettes.moinsUnAn).toBe(1_000_000);
  });
  it("contrôles croisés", () => {
    const c = controlesLiasse({ lignes, registreBrut: 11_000_000, registreAmort: 2_000_000 });
    expect(c.every((x) => x.ok)).toBe(true);
  });
  it("consolidation avec éliminations", () => {
    const r = consolider([
      { nom: "Mère SA", lignes: [{ compte: "411100", debit: 500, credit: 0, tiersNom: "Fille SARL" }, { compte: "701100", debit: 0, credit: 500 }, { compte: "521100", debit: 100, credit: 0 }, { compte: "101000", debit: 0, credit: 100 }] },
      { nom: "Fille SARL", lignes: [{ compte: "601100", debit: 500, credit: 0 }, { compte: "401100", debit: 0, credit: 500, tiersNom: "Mère SA" }] },
    ], ["18"]);
    expect(r.eliminations).toHaveLength(2);
    expect(r.ecartEliminations).toBe(0);
    expect(r.resultat).toBe(0);
  });
});
