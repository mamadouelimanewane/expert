import { describe, expect, it } from "vitest";
import { previsionTresorerie } from "@/lib/compta/prevision";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
describe("prévision de trésorerie 13 semaines", () => {
  it("place les flux par semaine, le retard en première semaine, repère le point bas", () => {
    const p = previsionTresorerie(1000, [{ date: d("2027-02-01"), montant: 500, libelle: "client en retard" }, { date: d("2027-03-17"), montant: -3000, libelle: "fournisseur" }, { date: d("2027-03-30"), montant: 2000, libelle: "client" }], d("2027-03-10"));
    expect(p.semaines[0]).toMatchObject({ semaine: "2027-03-08", encaissements: 500, solde: 1500 });
    expect(p.semaines[1]).toMatchObject({ decaissements: 3000, solde: -1500 });
    expect(p.tension).toBe(true);
    expect(p.semaines).toHaveLength(13);
  });
});
