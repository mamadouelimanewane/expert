import { describe, it, expect } from "vitest";
import { tableauFluxTresorerie } from "@/lib/compta/tft";
import { propositionsPassage, totauxPassage } from "@/lib/compta/passage-fiscal";
import { partApresCloture, lignesCutOff } from "@/lib/compta/cut-off";

const L = (e: string, compte: string, debit: number, credit: number) => ({ ecritureId: e, compte, debit, credit });

describe("Tableau des flux de trésorerie", () => {
  it("classe investissement et financement, concorde avec la CAFG et le BFR", () => {
    const ouverture = [L("an", "521100", 1000, 0), L("an", "101000", 0, 1000)];
    const mvt = [
      L("v", "411100", 5000, 0), L("v", "701100", 0, 5000), // vente à crédit
      L("e", "521100", 3000, 0), L("e", "411100", 0, 3000), // encaissement partiel
      L("a", "601100", 1000, 0), L("a", "521100", 0, 1000), // achat payé
      L("i", "244100", 2000, 0), L("i", "521100", 0, 2000), // investissement
      L("d", "681300", 400, 0), L("d", "284400", 0, 400), // dotation
      L("k", "521100", 1500, 0), L("k", "162100", 0, 1500), // emprunt
    ];
    const t = tableauFluxTresorerie(ouverture, mvt);
    expect(t.lignes.ZA).toBe(1000);
    expect(t.lignes.FG).toBe(-2000);
    expect(t.lignes.FO).toBe(1500);
    expect(t.lignes.FA).toBe(4000); // 3600 de résultat + 400 de dotation
    expect(t.lignes.FD).toBe(-2000);
    expect(t.lignes.ZB).toBe(2000);
    expect(t.lignes.ZH).toBe(2500);
    expect(t.ecartOperationnel).toBe(0);
  });
});

describe("Passage au résultat fiscal", () => {
  it("propose l'impôt et les amendes, calcule le résultat fiscal", () => {
    const p = propositionsPassage([{ compte: "891000", libelle: "IS", debit: 500, credit: 0 }, { compte: "658100", libelle: "Amende DGID", debit: 200, credit: 0 }, { compte: "601100", libelle: "achat", debit: 900, credit: 0 }]);
    expect(p.map((x) => [x.compte, x.montant])).toEqual([["891000", 500], ["658100", 200]]);
    expect(totauxPassage(1000, [...p, { type: "DEDUCTION", libelle: "Dividendes reçus", montant: 100 }]).resultatFiscal).toBe(1600);
  });
});

describe("Charges constatées d'avance", () => {
  it("prorata des jours après la clôture", () => {
    expect(partApresCloture(36500, new Date("2026-07-01"), new Date("2027-06-30"), new Date("2026-12-31"))).toBe(18100);
    expect(partApresCloture(1000, new Date("2026-01-01"), new Date("2026-12-31"), new Date("2026-12-31"))).toBe(0);
    const c = lignesCutOff([{ ligneId: "l", compte: "616000", libelle: "Assurance", montant: 36500, debut: new Date("2026-07-01"), fin: new Date("2027-06-30") }], new Date("2026-12-31"), { chargesAvance: "476000", produitsAvance: "477000" });
    expect(c.lignes.map((x) => [x.compte, x.debit, x.credit])).toEqual([["476000", 18100, 0], ["616000", 0, 18100]]);
  });
});
