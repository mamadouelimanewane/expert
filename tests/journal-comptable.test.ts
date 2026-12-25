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
    expect(b.lignes.find((l) => l.compte === "521")).toMatchObject({ soldeDebiteur: 1200, intitule: "Banques locales" });
    expect(resultatExercice(lignes)).toBe(200);
    const an = aNouveaux(lignes);
    expect(an).toEqual([{ compte: "101", libelle: "À-nouveau Capital social", debit: 0, credit: 1000 }, { compte: "521", libelle: "À-nouveau Banques locales", debit: 1200, credit: 0 }, { compte: "131", libelle: "Résultat net : bénéfice", debit: 0, credit: 200 }]);
    expect(an.reduce((t, l) => t + l.debit - l.credit, 0)).toBe(0);
    const f = fichierEcritures([{ journal: "BQ", journalLib: "Banque", numero: 7, date: new Date("2027-01-05"), piece: "R1", libelle: "Apport", valideeLe: new Date("2027-01-06"), lignes: [{ compte: "521", libelle: "Apport", debit: 1000, credit: 0, lettrage: null, lettreeLe: null }] }]);
    expect(f.split("\n")[1]).toBe("BQ;Banque;BQ000007;20270105;521;Banques locales;;;R1;20270105;Apport;1000,00;0,00;;;20270106;;");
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

import { tvaDuMois, isDeLExercice } from "@/lib/compta/fiscal-journal";
describe("déclarations depuis le journal", () => {
  it("TVA du mois : collectée − déductible, crédit reporté", () => {
    const t = tvaDuMois([{ compte: "4111", debit: 1180, credit: 0 }, { compte: "7011", debit: 0, credit: 1000 }, { compte: "4431", debit: 0, credit: 180 }, { compte: "4452", debit: 50, credit: 0 }, { compte: "4451", debit: 30, credit: 0 }], 20);
    expect(t).toMatchObject({ caHT: 1000, collectee: 180, deductibleBiens: 50, deductibleImmo: 30, tvaDue: 80, creditAReporter: 0 });
    expect(tvaDuMois([{ compte: "4452", debit: 100, credit: 0 }]).creditAReporter).toBe(100);
  });
  it("IS : résultat comptable et base imposable", () => {
    const r = isDeLExercice([{ compte: "7011", debit: 0, credit: 10_000_000 }, { compte: "6011", debit: 6_000_000, credit: 0 }], { pays: "SN", reintegrations: 500_000 });
    expect(r.resultatComptable).toBe(4_000_000);
    expect(r.baseImposable).toBe(4_500_000);
    expect(r.simulation?.isDu).toBeGreaterThan(0);
  });
});

import { proposerRapprochements, etatRapprochement } from "@/lib/compta/rapprochement";
describe("rapprochement bancaire du journal", () => {
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  const releves = [{ id: "r1", date: d("2027-01-05"), libelle: "VIR SENELEC FACTURE", montant: 50000, sens: "OUT" }, { id: "r2", date: d("2027-01-06"), libelle: "Versement client Diallo", montant: 200000, sens: "IN" }, { id: "r3", date: d("2027-01-07"), libelle: "Frais tenue compte", montant: 2500, sens: "OUT" }];
  const journal = [{ id: "j1", date: d("2027-01-03"), libelle: "Senelec janvier", debit: 0, credit: 50000 }, { id: "j2", date: d("2027-01-06"), libelle: "Règlement Diallo", debit: 200000, credit: 0 }, { id: "j3", date: d("2027-01-20"), libelle: "Chèque fournisseur", debit: 0, credit: 30000 }];
  it("rapproche montant, sens et date", () => {
    expect(proposerRapprochements(releves, journal).map((p) => [p.ligneReleveId, p.ligneEcritureId])).toEqual([["r1", "j1"], ["r2", "j2"]]);
  });
  it("explique l'écart par les lignes non pointées", () => {
    const e = etatRapprochement(releves, journal, new Set(["r1", "r2"]), new Set(["j1", "j2"]));
    expect(e).toMatchObject({ soldeJournal: 120000, soldeReleve: 147500, ecart: -27500, justifie: true });
  });
});

import { lireCsv, ecrituresDepuisExport, aNouveauxDepuisBalance } from "@/lib/compta/import-journal";
describe("reprise d'un autre logiciel", () => {
  it("FEC → écritures regroupées par pièce", () => {
    const fec = "JournalCode\tJournalLib\tEcritureNum\tEcritureDate\tCompteNum\tCompteLib\tEcritureLib\tDebit\tCredit\nVE\tVentes\t1\t20260105\t411000\tClients\tFacture 1\t1180,00\t0,00\nVE\tVentes\t1\t20260105\t701000\tVentes\tFacture 1\t0,00\t1000,00\nVE\tVentes\t1\t20260105\t443100\tTVA\tFacture 1\t0,00\t180,00\nAC\tAchats\t2\t20260106\t601000\tAchats\tFact F\t500,00\t0,00\nAC\tAchats\t2\t20260106\t401000\tFourn\tFact F\t0,00\t500,00\n";
    const r = ecrituresDepuisExport(lireCsv(fec));
    expect(r.ok && r.source).toBe("FEC");
    if (r.ok) { expect(r.ecritures).toHaveLength(2); expect(r.ecritures[0].lignes).toHaveLength(3); expect(r.desequilibrees).toEqual([]); }
  });
  it("balance d'ouverture → à-nouveaux de bilan", () => {
    const r = aNouveauxDepuisBalance(lireCsv('Compte;Intitulé;Solde débiteur;Solde créditeur\n101000;Capital;;"1 000 000"\n521000;Banque;"1 200 000";\n601000;Achats;50000;\n131000;Résultat;;200000'));
    expect(r.ok && r.lignes.length).toBe(3);
    if (r.ok) expect(r.ignores).toBe(1);
  });
});
