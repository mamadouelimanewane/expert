import { describe, expect, it } from "vitest";
import { controlerEcriture, contrepasser, prochainLettrage, controlerLettrage, balance, resultatExercice, aNouveaux, fichierEcritures } from "@/lib/compta/journal";

const L = (compte: string, debit: number, credit: number) => ({ compte, libelle: "x", debit, credit });
describe("Journal comptable professionnel", () => {
  it("contrôle l'équilibre, les comptes, les montants, le journal et les périodes verrouillées", () => {
    const ok = { date: "2027-03-10", libelle: "Facture F12", journal: "AC", lignes: [L("6011", 100000, 0), L("4452", 18000, 0), L("4011", 0, 118000)] };
    expect(controlerEcriture(ok, [], ["AC"])).toEqual([]);
    expect(controlerEcriture({ ...ok, lignes: [L("6011", 100, 0), L("4011", 0, 90)] }, [], ["AC"])[0]).toMatch(/déséquilibrée/);
    expect(controlerEcriture(ok, ["2027-03"], ["AC"])[0]).toMatch(/verrouillée/);
    expect(controlerEcriture({ ...ok, journal: "ZZ" }, [], ["AC"])[0]).toMatch(/inconnu/);
    expect(controlerEcriture({ ...ok, lignes: [L("6011", 100, 100), L("4011", 0, 0)] }, [], ["AC"]).join(" ")).toMatch(/soit un débit/);
    expect(controlerEcriture({ ...ok, lignes: [L("0601", 100, 0), L("4011", 0, 100)] }, [], ["AC"])[0]).toMatch(/compte invalide/);
  });
  it("contrepasse, lettre et numérote les lettrages", () => {
    expect(contrepasser([L("6011", 100, 0), L("4011", 0, 100)]).map((l) => [l.debit, l.credit])).toEqual([[0, 100], [100, 0]]);
    expect(prochainLettrage([])).toBe("A");
    expect(prochainLettrage(["A", "B"])).toBe("C");
    expect(prochainLettrage(Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)))).toBe("AA");
    const v = (d: number, c: number, compte = "4011") => ({ compte, debit: d, credit: c, validee: true, lettrage: null });
    expect(controlerLettrage([v(0, 118000), v(118000, 0)])).toBeNull();
    expect(controlerLettrage([v(0, 118000), v(100000, 0)])).toMatch(/écart/);
    expect(controlerLettrage([v(0, 1), v(1, 0, "4111")])).toMatch(/seul compte/);
  });
  it("produit la balance, le résultat, les à-nouveaux et le fichier des écritures", () => {
    const lignes = [L("521", 1000, 0), L("101", 0, 1000), L("6011", 300, 0), L("521", 0, 300), L("521", 500, 0), L("7011", 0, 500)];
    const b = balance(lignes);
    expect(b.totaux).toMatchObject({ debit: 1800, credit: 1800 });
    expect(b.lignes.find((l) => l.compte === "521")).toMatchObject({ soldeDebiteur: 1200, intitule: "Banques" });
    expect(resultatExercice(lignes)).toBe(200);
    const an = aNouveaux(lignes);
    expect(an).toEqual([{ compte: "101", libelle: "À-nouveau Capital", debit: 0, credit: 1000 }, { compte: "521", libelle: "À-nouveau Banques", debit: 1200, credit: 0 }, { compte: "131", libelle: "Résultat net : bénéfice", debit: 0, credit: 200 }]);
    expect(an.reduce((t, l) => t + l.debit - l.credit, 0)).toBe(0);
    const f = fichierEcritures([{ journal: "BQ", journalLib: "Banque", numero: 7, date: new Date("2027-01-05"), piece: "R1", libelle: "Apport", valideeLe: new Date("2027-01-06"), lignes: [{ compte: "521", libelle: "Apport", debit: 1000, credit: 0, lettrage: null, lettreeLe: null }] }]);
    expect(f.split("\n")[1]).toBe("BQ;Banque;BQ000007;20270105;521;Banques;;;R1;20270105;Apport;1000,00;0,00;;;20270106;;");
  });
});

import { existsSync, readFileSync } from "node:fs";
describe("journal comptable — câblage", () => {
  it("expose les routes et l'écran", () => {
    for (const r of ["journaux", "ecritures", "ecritures/[id]", "lettrage", "etats", "periodes", "cloture", "export", "reprise"]) expect(existsSync(`src/app/api/compta/${r}/route.ts`)).toBe(true);
    expect(readFileSync("src/components/layout/Sidebar.tsx", "utf8")).toContain("/comptabilite/journal");
  });
  it("une écriture validée n'est ni modifiable ni supprimable", () => {
    const s = readFileSync("src/app/api/compta/ecritures/[id]/route.ts", "utf8");
    expect(s.match(/statut === "VALIDEE"\) return NextResponse\.json\(\{ error/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
