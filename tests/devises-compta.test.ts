import { describe, expect, it } from "vitest";
import { ecartsDeConversion, contreValeur } from "@/lib/compta/devises";
import { controlerEcriture } from "@/lib/compta/journal";

describe("devises", () => {
  it("contre-valeur et écarts de conversion de clôture", () => {
    expect(contreValeur(1000, 655.957)).toBe(655957);
    const r = ecartsDeConversion([
      { id: "a", compte: "411100", tiersId: "t", debit: 600000, credit: 0, devise: "USD", montantDevise: 1000 },
      { id: "b", compte: "401100", tiersId: "f", debit: 0, credit: 590000, devise: "USD", montantDevise: 1000 },
    ], { USD: 620 });
    expect(r.gainsLatents).toBe(20000);
    expect(r.pertesLatentes).toBe(30000);
    expect(controlerEcriture({ date: "2027-12-31", libelle: "x", journal: "OD", lignes: r.lignes }, [], ["OD"])).toEqual([]);
  });
});
