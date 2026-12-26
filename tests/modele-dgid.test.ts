import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { ecrireCellules, lireZip, ecrireZip, remplirClasseur, serieExcel } from "@/lib/xlsx/remplir-modele";
import { remplissageModeleNormal, ACTIF_DGID } from "@/lib/ohada/modele-dgid";
import { genererEtatsFinanciers } from "@/lib/ohada/syscohada-engine";

function modeleFactice() {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Page de garde"]]), "Page de garde");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Fiche R1"]]), "Fiche de renseignement R1");
  const bilan: (string | number | null)[][] = [["BILAN PAYSAGE"], [], [], [], [], [], ["REF", "ACTIF", "Note", "", "N", "", "N-1", "REF", "PASSIF", "Note", "N", "N-1"], []];
  const actif = Object.keys(ACTIF_DGID), passif = ["CA", "CJ", "CP", "DJ", "DP", "DZ"];
  for (let i = 0; i < Math.max(actif.length, passif.length); i++) bilan.push([actif[i] ?? null, "x", null, null, null, null, null, passif[i] ?? null, "y"]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bilan), "BILAN PAYSAGE");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["CR"], [], [], [], [], [], ["REF"], ["TA"], ["RA"], ["XI"]]), "COMPTE DE RESULTAT");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["TFT"], [], [], [], [], [], ["REF"], ["ZA"], ["ZH"]]), "FLUX DE TRESORERIE");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx", bookSST: true }));
}

describe("remplissage du modèle officiel DGID", () => {
  it("relit et réécrit une archive à l'identique", () => {
    const m = modeleFactice();
    const z = lireZip(m);
    const relu = lireZip(ecrireZip(z));
    expect(relu.map((e) => e.nom)).toEqual(z.map((e) => e.nom));
    expect(relu.every((e, i) => e.donnees.equals(z[i].donnees))).toBe(true);
  });
  it("écrit dans une cellule existante en gardant son style, crée les cellules et lignes manquantes", () => {
    const xml = '<worksheet><sheetData><row r="2"><c r="A2" s="3"/><c r="C2" s="4"><v>1</v></c></row></sheetData></worksheet>';
    const s = ecrireCellules(xml, { A2: 10, B2: "texte & co", D5: 7 });
    expect(s).toContain('<c r="A2" s="3"><v>10</v></c>');
    expect(s).toMatch(/<c r="B2" t="inlineStr"><is><t xml:space="preserve">texte &amp; co<\/t><\/is><\/c><c r="C2"/);
    expect(s).toContain('<row r="5"><c r="D5"><v>7</v></c></row>');
  });
  it("place les montants des états sur les bonnes références, charges en négatif", () => {
    const B = (numero: string, debit: number, credit: number) => ({ numero, intitule: numero, debit, credit });
    const etats = genererEtatsFinanciers([B("101000", 0, 1000), B("241000", 600, 0), B("284000", 0, 100), B("521000", 800, 0), B("401000", 0, 300), B("701000", 0, 500), B("601000", 300, 0)], []);
    const rem = remplissageModeleNormal(etats, { n: { ZA: 0, ZH: 800 }, n1: null }, { raisonSociale: "Témoin SA", nif: "123", rccm: "", adresse: "Dakar", debut: new Date("2026-01-01T00:00:00Z"), fin: new Date("2026-12-31T00:00:00Z"), finPrecedent: null, dureeMois: 12 }, serieExcel);
    const { fichier, manquants } = remplirClasseur(modeleFactice(), rem);
    const wb = XLSX.read(fichier, { type: "buffer" });
    const cell = (f: string, ref: string) => wb.Sheets[f][ref]?.v;
    expect(manquants.filter((m) => !/référence (C[B-M]|D[A-V]|T[B-O]|R[B-S]|X[A-H]|Z[B-G]|F[A-Q])/.test(m))).toEqual([]);
    expect(cell("Page de garde", "L35")).toBe("Témoin SA");
    expect(cell("Page de garde", "M27")).toBe(serieExcel(new Date("2026-12-31T00:00:00Z")));
    // Actif : AI (DGID) = immobilisations corporelles ; ligne 9 = AD, 14 = AI.
    const rowOf = (code: string) => 9 + Object.keys(ACTIF_DGID).indexOf(code);
    expect(cell("BILAN PAYSAGE", `D${rowOf("AI")}`)).toBe(600);
    expect(cell("BILAN PAYSAGE", `E${rowOf("AI")}`)).toBe(100);
    expect(cell("BILAN PAYSAGE", `F${rowOf("AZ")}`)).toBe(500);
    expect(cell("BILAN PAYSAGE", `F${rowOf("BZ")}`)).toBe(1300);
    expect(cell("BILAN PAYSAGE", "K9")).toBe(1000);
    expect(cell("COMPTE DE RESULTAT", "E8")).toBe(500);
    expect(cell("COMPTE DE RESULTAT", "E9")).toBe(-300);
    expect(cell("COMPTE DE RESULTAT", "E10")).toBe(200);
    expect(cell("FLUX DE TRESORERIE", "E9")).toBe(800);
  });
});

import { lignesParCode } from "@/lib/xlsx/remplir-modele";
describe("recherche des références", () => {
  it("une cellule vide auto-fermante n'absorbe pas la suivante", () => {
    const xml = '<sheetData><row r="8"><c r="H8" s="2"/><c r="I8" t="s"><v>0</v></c></row><row r="9"><c r="H9" t="s"><v>1</v></c></row></sheetData>';
    const m = lignesParCode(xml, ["DZ", "CA"], "H");
    expect(m.get("CA")).toBe(9);
    expect(m.has("DZ")).toBe(false);
  });
});
