import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { remplirClasseur, serieExcel } from "@/lib/xlsx/remplir-modele";
import { bilanSMT, codeFormeJuridique, compteResultatSMT, remplissageModeleSMT } from "@/lib/ohada/smt-dgid";
import { mouvementsComptes, remplissageCompteAmortissement, remplissageProvisions } from "@/lib/ohada/amort-prov-dgid";

const B = (numero: string, debit: number, credit: number) => ({ numero, debit, credit });
// Exercice SMT : apport 1 000 000, ventes 3 000 000, achats 1 200 000, loyer 300 000, matériel 400 000 amorti 100 000,
// créances clients 200 000, dettes fournisseurs 150 000.
const balance = [
  B("104100", 0, 1_000_000), B("244100", 400_000, 0), B("284410", 0, 100_000),
  B("411000", 200_000, 0), B("401000", 0, 150_000), B("571100", 1_650_000, 0), B("521100", 450_000, 0),
  B("701100", 0, 3_200_000), B("601100", 1_350_000, 0), B("622100", 300_000, 0), B("681300", 100_000, 0),
];
const rubriques = { VENTES_MARCH: 3_000_000, ACHATS_MARCH: 1_200_000, LOYERS: 300_000, INVEST: 400_000, APPORTS: 1_000_000 };
const id = { raisonSociale: "Boutique Témoin", nif: "0045123452", rccm: "SN-DKR-2024-A-1", adresse: "Médina, Dakar", formeJuridique: "Entreprise individuelle", debut: new Date("2026-01-01T00:00:00Z"), fin: new Date("2026-12-31T00:00:00Z"), finPrecedent: null, dureeMois: 12 };

describe("bilan et compte de résultat SMT", () => {
  it("bilan équilibré, résultat des comptes de gestion", () => {
    const b = bilanSMT(balance);
    expect(b.actif.immobilisations).toEqual({ brut: 400_000, amort: 100_000, net: 300_000 });
    expect(b.actif.caisse).toBe(1_650_000);
    expect(b.passif.resultat).toBe(1_450_000);
    expect(b.totalActif).toBe(b.totalPassif);
  });
  it("résultat SMT = recettes − dépenses + variations − dotations", () => {
    const b = bilanSMT(balance);
    const precedent = bilanSMT([]);
    const cr = compteResultatSMT(rubriques, b, precedent);
    expect(cr.recettes).toBe(3_000_000);
    expect(cr.depenses).toBe(1_500_000);
    // + créances 200 000 − dettes 150 000 − dotations 100 000
    expect(cr.resultat).toBe(1_450_000);
  });
  it("codes de forme juridique de la table des codes", () => {
    expect(codeFormeJuridique("SARL")).toBe("02");
    expect(codeFormeJuridique("Société anonyme")).toBe("01");
    expect(codeFormeJuridique("GIE")).toBe("06");
    expect(codeFormeJuridique("")).toBeNull();
  });
});

const wbCr = (rem: { feuille: string; cellules?: Record<string, unknown> }[]) => rem.find((x) => x.feuille === "CPTE DE RESULTAT SMT")?.cellules?.C32;
describe("modèle officiel SMT réel", () => {
  it("remplit le classeur sans élément manquant et efface les exemples", () => {
    const { remplissages, alertes } = remplissageModeleSMT({ id, balance, balanceN1: null, ouverture: [], rubriques, rubriquesN1: null, creances: [{ nom: "Client A", debut: 0, fin: 200_000 }], dettes: [{ nom: "Grossiste B", debut: 0, fin: 150_000 }] }, serieExcel);
    expect(alertes.some((a) => a.includes("aucun à-nouveau"))).toBe(true);
    expect(alertes.some((a) => a.includes("différent du résultat comptable"))).toBe(false);
    expect(wbCr(remplissages)).toBe(1_450_000);
    const { fichier, manquants } = remplirClasseur(readFileSync("public/modeles-dgid/smt.xlsx"), remplissages);
    expect(manquants).toEqual([]);
    const wb = XLSX.read(fichier, { type: "buffer" });
    const bil = wb.Sheets["BILAN SMT"];
    expect(bil.B4.v).toBe("Boutique Témoin");
    expect(bil.E12.v).toBe(300_000);
    expect(bil.E22.v).toBe(bil.J22.v);
    const cr = wb.Sheets["CPTE DE RESULTAT SMT"];
    expect(cr.C13.v).toBe(3_000_000);
    expect(cr.C16.v).toBe(1_200_000);
    expect(cr.C15.v).toBe(3_000_000);
    expect(wb.Sheets["FICHE DE DEPOT"].L33.v).toBe("Boutique Témoin");
    expect(wb.Sheets["FICHE DE RENSEIGNEMENT R1"].J3.v).toBe("Boutique Témoin");
    expect(wb.Sheets["FICHE DIRIGEANTS"].A15?.v).toBeUndefined();
    expect(wb.Sheets["ETAT DES DETTES ET DES CREANCES"].B10.v).toBe("Client A");
    expect(wb.Sheets["ETAT DES DETTES ET DES CREANCES"].C25.v).toBe(150_000);
  });
});

describe("annexes amortissements et provisions", () => {
  const L = (ecritureId: string, compte: string, debit: number, credit: number) => ({ ecritureId, compte, debit, credit });
  const lignes = [
    L("an", "284420", 0, 500_000), L("an", "283100", 0, 2_000_000), L("an", "284500", 0, 800_000),
    L("d1", "284420", 0, 250_000), L("d1", "283100", 0, 400_000), L("d1", "284500", 0, 300_000), L("d1", "281300", 0, 60_000),
    L("c1", "284500", 200_000, 0),
    L("p1", "491100", 0, 120_000), L("p2", "491100", 30_000, 0), L("p3", "194000", 0, 50_000),
  ];
  const an = new Set(["an"]);
  it("mouvements : ouverture, dotations, reprises", () => {
    expect(mouvementsComptes(lignes, an, ["2845"]).get("284500")).toEqual({ debut: 800_000, dotations: 300_000, reprises: 200_000, fin: 900_000 });
  });
  it("compte d'amortissement sur le modèle réel", () => {
    const a = remplissageCompteAmortissement(lignes, an);
    expect(a.total).toBe(4_110_000);
    expect(a.nonDetaille).toBe(900_000);
    const { fichier, manquants } = remplirClasseur(readFileSync("public/modeles-dgid/compte-amortissement.xlsx"), [a.remplissage]);
    expect(manquants).toEqual([]);
    const s = XLSX.read(fichier, { type: "buffer" }).Sheets.Feuil1;
    expect(s.E4.v).toBe(2_400_000);
    expect(s.E7.v).toBe(750_000);
    expect(s.E14.v).toBe(60_000);
    expect(s.E24.v).toBe(4_110_000);
  });
  it("provisions sur le modèle réel", () => {
    const p = remplissageProvisions(lignes, an, () => "");
    expect(p.nombre).toBe(2);
    const s = XLSX.read(remplirClasseur(readFileSync("public/modeles-dgid/compte-provision.xlsx"), [p.remplissage]).fichier, { type: "buffer" }).Sheets.Feuil1;
    expect(s.A4.v).toBe("Provisions pour risques et charges");
    expect(s.C5.v).toBe(50_000);
    expect(s.B7.v).toBe(30_000);
    expect(s.C7.v).toBe(120_000);
  });
});
