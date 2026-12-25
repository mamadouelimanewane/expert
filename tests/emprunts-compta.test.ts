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

import { lignesGuidees } from "@/lib/compta/saisie-guidee";
import { COMPTES_PAR_DEFAUT } from "@/lib/compta/parametres";
import { ecartDeReglement } from "@/lib/compta/devises";
const eq = (l: { debit: number; credit: number }[]) => Math.round(l.reduce((s, x) => s + x.debit - x.credit, 0) * 100) / 100;

describe("Opérations courantes", () => {
  it("encaissement avec escompte accordé : 673 au débit, écriture équilibrée", () => {
    const l = lignesGuidees({ type: "REGLEMENT_CLIENT", montant: 100000, escompte: 2000, libelle: "x", comptes: COMPTES_PAR_DEFAUT });
    expect(eq(l)).toBe(0);
    expect(l.find((x) => x.compte === "673000")?.debit).toBe(2000);
  });
  it("note de frais : charge + TVA au débit, salarié au crédit", () => {
    const l = lignesGuidees({ type: "NOTE_DE_FRAIS", montant: 11800, libelle: "x", comptes: COMPTES_PAR_DEFAUT });
    expect(eq(l)).toBe(0);
    expect(l.find((x) => x.compte.startsWith("42"))?.credit).toBe(11800);
  });
  it("remise à l'escompte : 412 crédité, agios en 675", () => {
    const l = lignesGuidees({ type: "REMISE_ESCOMPTE", montant: 500000, escompte: 7500, libelle: "x", comptes: COMPTES_PAR_DEFAUT });
    expect(eq(l)).toBe(0);
    expect(l.find((x) => x.compte === "675000")?.debit).toBe(7500);
  });
  it("écart de change au règlement", () => {
    expect(ecartDeReglement([{ debit: 65595.7, credit: 0, devise: "USD", montantDevise: 100 }, { debit: 0, credit: 60000, devise: "USD", montantDevise: 100 }])).toEqual({ montant: 5595.7 });
    expect("erreur" in ecartDeReglement([{ debit: 100, credit: 0, devise: "USD", montantDevise: 1 }, { debit: 0, credit: 50, devise: "USD", montantDevise: 0.5 }])).toBe(true);
  });
});
