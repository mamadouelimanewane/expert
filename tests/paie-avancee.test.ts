import { describe, expect, it } from "vitest";
import { libelleMois, moisDePeriode, moisSuivant } from "@/lib/payroll/periode";
import { desimputer, echeancier, imputerSurEcheancier, reechelonner, retenuesDuMois, soldeAvance, type Avance, type RetenueDiverse } from "@/lib/payroll/retenues";
import { controlerCoordonnees, csvMobileMoney, formaterTelephone, ibanValide, nombreEnLettres } from "@/lib/payroll/virements";

describe("mois de paie", () => {
  it("lit les libellés courants", () => {
    expect(moisDePeriode("juin 2026")).toBe("2026-06");
    expect(moisDePeriode("Février 2027")).toBe("2027-02");
    expect(moisDePeriode("06/2026")).toBe("2026-06");
    expect(moisDePeriode("2026-6")).toBe("2026-06");
    expect(moisDePeriode("Prime")).toBeNull();
    expect(moisSuivant("2026-12")).toBe("2027-01");
    expect(libelleMois("2026-06")).toBe("juin 2026");
  });
});

describe("avances, prêts et retenues", () => {
  it("échéancier égal, arrondi sur la dernière", () => {
    expect(echeancier(100000, 3, "2026-11")).toEqual([{ mois: "2026-11", montant: 33333 }, { mois: "2026-12", montant: 33333 }, { mois: "2027-01", montant: 33334 }]);
  });
  it("retient dans l'ordre et plafonne au net", () => {
    const av: Avance[] = [{ id: "p", type: "PRET", libelle: "Prêt", montant: 300000, statut: "EN_COURS", echeancier: echeancier(300000, 3, "2026-06") }];
    const re: RetenueDiverse[] = [{ id: "s", type: "SAISIE", libelle: "Saisie", mode: "MONTANT", valeur: 50000, plafondTotal: 120000, cumulRetenu: 100000, debut: "2026-01", fin: null, statut: "ACTIVE" }];
    const r = retenuesDuMois("2026-06", 110000, av, re);
    expect(r.lignes.map((l) => [l.refId, l.montant])).toEqual([["s", 20000], ["p", 90000]]);
    expect(r.netAPayer).toBe(0);
    expect(r.avertissements.join(" ")).toMatch(/non retenus/);
    expect(r.avertissements.join(" ")).toMatch(/quotité/);
  });
  it("rattrape les échéances antérieures et pourcentage du net", () => {
    const av: Avance[] = [{ id: "a", type: "AVANCE", libelle: "Avance", montant: 60000, statut: "EN_COURS", echeancier: echeancier(60000, 3, "2026-04") }];
    const re: RetenueDiverse[] = [{ id: "c", type: "CESSION", libelle: "Cession", mode: "POURCENT_NET", valeur: 10, plafondTotal: null, cumulRetenu: 0, debut: "2026-01", fin: "2026-05", statut: "ACTIVE" }];
    const r = retenuesDuMois("2026-05", 500000, av, re);
    expect(r.lignes.map((l) => [l.refId, l.montant])).toEqual([["c", 50000], ["a", 40000]]);
    expect(retenuesDuMois("2026-06", 500000, av, re).lignes.find((l) => l.refId === "c")).toBeUndefined();
  });
  it("imputation, annulation, solde, rééchelonnement", () => {
    let e = echeancier(90000, 3, "2026-01");
    e = imputerSurEcheancier(e, 45000, "2026-02", "b1");
    expect(soldeAvance(e)).toMatchObject({ retenu: 45000, restant: 45000, solde: false });
    expect(soldeAvance(desimputer(e, "b1", 45000)).retenu).toBe(0);
    const r = reechelonner(e, 5, "2026-03");
    expect(soldeAvance(r).total).toBe(90000);
    expect(r.filter((x) => !x.retenu)).toHaveLength(5);
  });
});

describe("virements", () => {
  it("contrôle IBAN et RIB UEMOA", () => {
    expect(ibanValide("FR14 2004 1010 0505 0001 3M02 606")).toBe(true);
    expect(ibanValide("FR15 2004 1010 0505 0001 3M02 606")).toBe(false);
    expect(controlerCoordonnees("VIREMENT", "SN0120100100123456789012", null)).toMatchObject({ ok: true, format: "RIB" });
    expect(controlerCoordonnees("VIREMENT", "123", null).ok).toBe(false);
    expect(controlerCoordonnees("WAVE", null, "77 123 45 67").ok).toBe(true);
    expect(controlerCoordonnees(null, null, null).ok).toBe(false);
  });
  it("numéros et fichier Mobile Money", () => {
    expect(formaterTelephone("77 123 45 67", "SN", "INTERNATIONAL")).toBe("+221771234567");
    expect(formaterTelephone("+221 77 123 45 67", "SN", "NATIONAL")).toBe("771234567");
    expect(formaterTelephone("00225 07 01 02 03 04", "CI", "SANS_PLUS")).toBe("2250701020304");
    const csv = csvMobileMoney([{ nom: "Awa Ndiaye", telephone: "771234567", montant: 250000.4, reference: "Salaire juin 2026" }], "SN", { separateur: ";", telephone: "INTERNATIONAL", entete: true, colonnes: ["telephone", "montant", "nom", "reference"] });
    expect(csv).toBe("Numero;Montant;Nom;Reference\r\n+221771234567;250000;Awa Ndiaye;Salaire juin 2026");
  });
  it("montant en lettres", () => {
    expect(nombreEnLettres(0)).toBe("zéro");
    expect(nombreEnLettres(21)).toBe("vingt et un");
    expect(nombreEnLettres(71)).toBe("soixante et onze");
    expect(nombreEnLettres(80)).toBe("quatre-vingts");
    expect(nombreEnLettres(91)).toBe("quatre-vingt-onze");
    expect(nombreEnLettres(200)).toBe("deux cents");
    expect(nombreEnLettres(201)).toBe("deux cent un");
    expect(nombreEnLettres(1000)).toBe("mille");
    expect(nombreEnLettres(80000)).toBe("quatre-vingt mille");
    expect(nombreEnLettres(200000)).toBe("deux cent mille");
    expect(nombreEnLettres(1250300)).toBe("un million deux cent cinquante mille trois cents");
    expect(nombreEnLettres(2000000)).toBe("deux millions");
  });
});

import { cumulsAnnuels } from "@/lib/payroll/cumuls";
import { proposerRapprochements } from "@/lib/payroll/rapprochement-paie";

describe("cumuls et rapprochement", () => {
  it("cumule l'année jusqu'au mois", () => {
    const b = (mois: string, brut: number) => ({ mois, grossSalary: brut, taxableIncome: brut, taxes: 10, employeeSocials: 5, employerSocials: 20, netSalary: brut - 15, netAPayer: null });
    expect(cumulsAnnuels([b("2025-12", 100), b("2026-01", 200), b("2026-02", 300), b("2026-03", 400)], "2026-02")).toMatchObject({ bulletins: 2, brut: 500, impots: 20, net: 470, netPaye: 470 });
  });
  it("propose le mouvement de même montant, nom prioritaire, sans doublon", () => {
    const d = new Date("2026-06-28");
    const p = proposerRapprochements(
      [{ payslipId: "a", nom: "Awa Ndiaye", montant: 250000, mode: "VIREMENT" }, { payslipId: "b", nom: "Moussa Diop", montant: 250000, mode: "VIREMENT" }, { payslipId: "c", nom: "Fatou Sall", montant: 90000, mode: "WAVE" }],
      [{ id: "m1", source: "BANQUE", date: d, libelle: "VIR SALAIRE DIOP MOUSSA", montant: 250000 }, { id: "m2", source: "BANQUE", date: d, libelle: "VIREMENT", montant: 250000 }, { id: "m3", source: "BANQUE", date: d, libelle: "SALL", montant: 90000 }],
    );
    expect(p.b?.mouvement.id).toBe("m1");
    expect(p.a?.mouvement.id).toBe("m2");
    expect(p.c).toBeNull();
  });
});
