import { describe, expect, it } from "vitest";
import { amortissementALaSortie, depreciationsClients, ecritureCession, tableauImmobilisations } from "@/lib/compta/immobilisations";
import { controlerEcriture } from "@/lib/compta/journal";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const v = { id: "1", code: "V1", label: "Véhicule", category: "Transport", value: 12_000_000, purchaseDate: d("2025-01-01"), serviceDate: d("2025-01-01"), usefulLifeYears: 4, residualValue: 0, depreciationMethod: "LINEAIRE", status: "FOUND" };
const ok = (lignes: Parameters<typeof controlerEcriture>[0]["lignes"]) => controlerEcriture({ date: "2027-06-30", libelle: "x", journal: "OD", lignes }, [], ["OD"]);

describe("immobilisations de bout en bout", () => {
  it("amortissements à la sortie et écriture de cession", () => {
    const a = amortissementALaSortie(v, d("2027-06-30"));
    expect(a).toMatchObject({ cumulAnterieur: 6_000_000, complementaire: 1_500_000, total: 7_500_000 });
    const c = ecritureCession(v, d("2027-06-30"), 5_000_000);
    expect(c.vnc).toBe(4_500_000);
    expect(c.plusValue).toBe(500_000);
    expect(ok(c.lignes)).toEqual([]);
  });
  it("tableau des immobilisations", () => {
    const t = tableauImmobilisations([v, { ...v, id: "2", code: "V2", value: 6_000_000, purchaseDate: d("2027-03-01"), serviceDate: d("2027-03-01") }], d("2027-01-01"), d("2027-12-31"));
    expect(t[0]).toMatchObject({ compte: "245000", brutDebut: 12_000_000, acquisitions: 6_000_000, brutFin: 18_000_000, amortDebut: 6_000_000 });
  });
  it("dépréciation des créances douteuses", () => {
    const r = depreciationsClients([{ tiersId: "t", nom: "X", compte: "411100", montantTTC: 1_180_000, jours: 400 }, { tiersId: "u", nom: "Y", compte: "411100", montantTTC: 590_000, jours: 200 }, { tiersId: "w", nom: "Z", compte: "411100", montantTTC: 100, jours: 10 }], [{ jours: 180, taux: 50 }, { jours: 365, taux: 100 }], 18);
    expect(r.total).toBe(1_250_000);
    expect(ok(r.lignes)).toEqual([]);
  });
});
