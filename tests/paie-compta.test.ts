import { describe, expect, it } from "vitest";
import { COMPTES_PAR_DEFAUT } from "@/lib/compta/parametres";
import { ecritureAvance, ecritureReglement, ecritureReversement, ecritureSalaires, groupesReglement, lireParametresPaie, ventilerCotisations, type BulletinPaie } from "@/lib/compta/paie-compta";

const C = COMPTES_PAR_DEFAUT;
const P = lireParametresPaie({});
const solde = (l: { debit: number; credit: number }[]) => Math.round(l.reduce((s, x) => s + x.debit - x.credit, 0));
const sn: BulletinPaie = { id: "b1", employeeId: "e1", nom: "Awa Ndiaye", country: "SN", grossSalary: 500000, netSalary: 400000, taxes: 60000, employeeSocials: 40000, employerSocials: 90000,
  detail: { ipresRegimeGeneral: 28000, ipresRegimeComplementaire: 0, ipmSalarial: 12000, ipresRegimeGeneralPatronal: 42000, ipresRegimeComplementairePatronal: 0, cssPrestationsFamiliales: 21000, cssAccidentTravail: 3000, cfce: 12000, ipmPatronal: 12000 } };
const ci: BulletinPaie = { id: "b2", employeeId: "e2", nom: "Kouassi Yao", country: "CI", grossSalary: 400000, netSalary: 330000, taxes: 40000, employeeSocials: 30000, employerSocials: 70000, retenues: [{ source: "AVANCE", montant: 20000 }, { source: "RETENUE", montant: 10000 }], netAPayer: 300000,
  detail: { cnpsRetraite: 25200, cmuSalarial: 1000, cnpsRetraitePatronal: 30800, cnpsPrestationsFamiliales: 20000, cnpsMaternite: 3000, cnpsAccidentTravail: 8000, cmuPatronal: 1000, taxeApprentissage: 1600, formationProfessionnelle: 5600 } };

describe("paie → comptabilité", () => {
  it("ventile les cotisations par organisme (Sénégal)", () => {
    const v = ventilerCotisations(sn);
    expect(v.detaille).toBe(true);
    expect(v.parts.find((p) => p.poste === "RETRAITE")).toMatchObject({ salarie: 28000, patronal: 42000 });
    expect(v.parts.find((p) => p.poste === "TAXES_SALAIRES")?.patronal).toBe(12000);
    expect(v.ecartPatronal).toBe(0);
  });
  it("absorbe un écart d'arrondi et les bulletins sans détail", () => {
    const v = ventilerCotisations({ ...sn, detail: null });
    expect(v.detaille).toBe(false);
    expect(v.parts[0]).toMatchObject({ poste: "SECURITE_SOCIALE", salarie: 40000, patronal: 90000 });
  });
  it("écriture détaillée équilibrée, taxes patronales en charges d'impôts", () => {
    const e = ecritureSalaires([sn], "juin 2026", C, P);
    expect(solde(e.lignes)).toBe(0);
    const l = (c: string) => e.lignes.find((x) => x.compte === c);
    expect(l(C.salaires)?.debit).toBe(500000);
    expect(l(C.chargesSociales)?.debit).toBe(78000);
    expect(l("641300")?.debit).toBe(12000);
    expect(l("432100")?.credit).toBe(70000);
    expect(l("431100")?.credit).toBe(24000);
    expect(l("433100")?.credit).toBe(24000);
    expect(e.lignes.filter((x) => x.compte === "447200").reduce((s, x) => s + x.credit, 0)).toBe(60000 + 12000);
    expect(l(C.personnel)?.credit).toBe(400000);
    expect(e.avertissements).toEqual([]);
  });
  it("retenues et net par salarié avec tiers", () => {
    const e = ecritureSalaires([sn, ci], "juin 2026", C, { ...P, parSalarie: true }, { e1: "t1", e2: "t2" });
    expect(solde(e.lignes)).toBe(0);
    expect(e.lignes.find((x) => x.compte === "421100")?.credit).toBe(20000);
    expect(e.lignes.find((x) => x.compte === "423100")?.credit).toBe(10000);
    const nets = e.lignes.filter((x) => x.compte === C.personnel);
    expect(nets.map((x) => [x.tiersId, x.credit])).toEqual([["t1", 400000], ["t2", 300000]]);
  });
  it("mode global : un compte d'organismes", () => {
    const e = ecritureSalaires([sn], "juin 2026", C, { ...P, detail: false });
    expect(solde(e.lignes)).toBe(0);
    expect(e.lignes.find((x) => x.compte === C.organismesSociaux)?.credit).toBe(130000);
  });
  it("règlements groupés par date et trésorerie, avance, reversement", () => {
    const d = new Date("2026-06-30");
    const g = groupesReglement([{ id: "b1", employeeId: "e1", nom: "A", montant: 400000, mode: "VIREMENT", date: d }, { id: "b2", employeeId: "e2", nom: "B", montant: 300000, mode: "VIREMENT", date: d }, { id: "b3", employeeId: "e3", nom: "C", montant: 90000, mode: "ESPECES", date: d }], C, P);
    expect(g.map((x) => [x.compte, x.lignes.length])).toEqual([[C.banque, 2], [C.caisse, 1]]);
    const r = ecritureReglement(g[0], "juin 2026", C, P);
    expect(solde(r)).toBe(0);
    expect(r[0].debit).toBe(700000);
    expect(solde(ecritureAvance({ libelle: "Avance", montant: 50000, nom: "A" }, C.caisse, P))).toBe(0);
    expect(ecritureReversement("RETRAITE", "IPRES juin", 70000, C.banque, C, P)[0]).toMatchObject({ compte: "432100", debit: 70000 });
  });
});

import { rapprocherPaie } from "@/lib/compta/rapprochement-paie";

describe("concordance avec l'écriture détaillée", () => {
  it("l'écriture générée concorde avec les bulletins", () => {
    const e = ecritureSalaires([sn, ci], "juin 2026", C, P);
    const totaux = { brut: 900000, net: 730000, impots: 100000, salariales: 70000, patronales: 160000, retenues: 30000, taxesPatronales: 12000 + 7200 };
    const r = rapprocherPaie(totaux, e.lignes, C, { charge: P.comptes.taxesSalairesCharge, dette: P.comptes.taxesSalairesDette });
    expect(r.points.filter((x) => Math.abs(x.ecart) >= 1)).toEqual([]);
    expect(r.concordant).toBe(true);
  });
});
