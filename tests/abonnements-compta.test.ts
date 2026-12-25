import { describe, expect, it } from "vitest";
import { moisAGenerer } from "@/lib/compta/abonnements";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
describe("abonnements d'écritures", () => {
  it("mois échus, après le dernier généré, avant la fin", () => {
    expect(moisAGenerer({ debut: d("2027-01-01"), fin: null, dernierMois: null, jour: 5 }, d("2027-03-10"))).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(moisAGenerer({ debut: d("2027-01-01"), fin: null, dernierMois: "2027-02", jour: 15 }, d("2027-03-10"))).toEqual([]);
    expect(moisAGenerer({ debut: d("2027-01-01"), fin: d("2027-02-28"), dernierMois: null, jour: 31 }, d("2027-06-10"))).toEqual(["2027-01", "2027-02"]);
  });
});
