import { describe, expect, it } from "vitest";
import { capitalRestantDu, interetsCourus, lignesEcheance, tableauRemboursement } from "@/lib/compta/emprunts";
import { controlerEcriture } from "@/lib/compta/journal";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
describe("emprunts", () => {
  const t = tableauRemboursement({ capital: 12_000_000, tauxAnnuel: 9, nombreEcheances: 36, periodicite: 12, premiereEcheance: d("2027-02-01"), assurance: 5000 });
  it("tableau à échéances constantes, capital totalement remboursé", () => {
    expect(t).toHaveLength(36);
    expect(Math.round(t.reduce((s, x) => s + x.capital, 0))).toBe(12_000_000);
    expect(t[0].interets).toBe(90000);
    expect(Math.abs(t[0].capital + t[0].interets - (t[10].capital + t[10].interets))).toBeLessThan(1);
    expect(t.at(-1)!.capitalFin).toBe(0);
  });
  it("écriture d'échéance équilibrée et intérêts courus", () => {
    expect(controlerEcriture({ date: "2027-02-01", libelle: "x", journal: "BQ", lignes: lignesEcheance({ libelle: "Prêt", compteDette: "162100", compteInterets: "671100", compteTresorerie: "521100" }, t[0], "625100") }, [], ["BQ"])).toEqual([]);
    const ic = interetsCourus(t, d("2027-12-31"), 12);
    expect(ic).toBeGreaterThan(0);
    expect(ic).toBeLessThan(t[11].interets);
    expect(capitalRestantDu(t, d("2027-12-31"), 12_000_000)).toBe(t[10].capitalFin);
  });
});
