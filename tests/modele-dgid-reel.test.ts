import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { remplirClasseur, serieExcel } from "@/lib/xlsx/remplir-modele";
import { remplissageModeleNormal } from "@/lib/ohada/modele-dgid";
import { genererEtatsFinanciers } from "@/lib/ohada/syscohada-engine";

describe("modèle officiel DGID réel (système normal)", () => {
  it("remplit le classeur officiel sans référence manquante", () => {
    const modele = readFileSync("public/modeles-dgid/systeme-normal.xlsx");
    const B = (numero: string, debit: number, credit: number) => ({ numero, intitule: numero, debit, credit });
    const bal = [B("101000", 0, 10_000_000), B("213000", 500_000, 0), B("241000", 6_000_000, 0), B("284100", 0, 1_200_000), B("311000", 900_000, 0), B("411100", 2_000_000, 0), B("521000", 4_000_000, 0), B("401100", 0, 1_500_000), B("701100", 0, 9_000_000), B("601100", 5_000_000, 0), B("661100", 1_500_000, 0), B("681300", 1_200_000, 0), B("891000", 400_000, 0), B("121000", 0, 0)];
    const etats = genererEtatsFinanciers(bal, []);
    const rem = remplissageModeleNormal(etats, { n: { ZA: 1_000_000, FA: 2_000_000, ZH: 4_000_000 }, n1: null }, { raisonSociale: "Témoin SA", nif: "0045123452A2", rccm: "SN-DKR-2015-B-8421", adresse: "Dakar", debut: new Date("2026-01-01T00:00:00Z"), fin: new Date("2026-12-31T00:00:00Z"), finPrecedent: new Date("2025-12-31T00:00:00Z"), dureeMois: 12 }, serieExcel);
    const { fichier, manquants } = remplirClasseur(modele, rem);
    expect(manquants).toEqual([]);
    writeFileSync("/tmp/dgid-rempli.xlsx", fichier);
    const wb = XLSX.read(fichier, { type: "buffer" });
    expect(wb.SheetNames.length).toBe(55);
    const b = wb.Sheets["BILAN PAYSAGE"];
    expect(b.A14.v).toBe("AI");
    expect(b.D14.v).toBe(6_000_000);
    expect(b.E14.v).toBe(1_200_000);
    expect(b.F9.v).toBe(500_000);
    expect(b.H9.v).toBe("CA");
    expect(b.K9.v).toBe(10_000_000);
    const cr = wb.Sheets["COMPTE DE RESULTAT"];
    expect(cr.E8.v).toBe(9_000_000);
    expect(cr.E9.v).toBe(-5_000_000);
    expect(wb.Sheets["Page de garde"].L35.v).toBe("Témoin SA");
  });
});

describe("valeurs en cache des en-têtes", () => {
  it("les formules de reprise affichent les valeurs saisies sans recalcul", () => {
    const wb = XLSX.read(readFileSync("/tmp/dgid-rempli.xlsx"), { type: "buffer" });
    expect(wb.Sheets["Fiche de renseignement R1"].J4.v).toBe("Témoin SA");
    expect(wb.Sheets["Fiche de renseignement R1"].J10.v).toBe("0045123452A2");
    expect(wb.Sheets["BILAN PAYSAGE"].J3.v).toBe(serieExcel(new Date("2026-12-31T00:00:00Z")));
    expect(wb.Sheets["COMPTE DE RESULTAT"].B5.v).toBe("0045123452A2");
  });
});

import { remplissageNotes } from "@/lib/ohada/notes-dgid";
describe("notes annexes au modèle DGID", () => {
  it("remplit les notes chiffrées avec contrôle des libellés", () => {
    const modele = readFileSync("public/modeles-dgid/systeme-normal.xlsx");
    const S = (numero: string, debit: number, credit: number) => ({ numero, debit, credit });
    const n = [S("311000", 900_000, 0), S("391000", 0, 100_000), S("411100", 2_000_000, 0), S("416000", 300_000, 0), S("521100", 4_000_000, 0), S("522000", 0, 250_000), S("571000", 150_000, 0), S("401100", 0, 1_500_000), S("408100", 0, 200_000), S("422000", 0, 300_000), S("431000", 0, 120_000), S("443100", 0, 180_000), S("701100", 0, 9_000_000), S("706100", 0, 1_000_000), S("601100", 5_000_000, 0), S("6052", 80_000, 0), S("622000", 600_000, 0), S("631000", 40_000, 0), S("641000", 90_000, 0), S("661100", 1_500_000, 0), S("664100", 300_000, 0), S("671000", 50_000, 0)];
    const n1 = [S("311000", 700_000, 0), S("701100", 0, 8_000_000)];
    const { fichier, manquants } = remplirClasseur(modele, remplissageNotes(n, n1));
    expect(manquants).toEqual([]);
    const wb = XLSX.read(fichier, { type: "buffer" });
    const v = (f: string, r: string) => wb.Sheets[f]?.[r]?.v;
    expect(v("Note 6", "B9")).toBe(900_000);
    expect(v("Note 6", "C9")).toBe(700_000);
    expect(v("Note 6", "D9")).toBe(28.6);
    expect(v("Note 6", "B20")).toBe(800_000);
    expect(v("Note 7", "B17")).toBe(2_300_000);
    expect(v("Note 11", "B9")).toBe(4_000_000);
    expect(v("Note 11", "B21")).toBe(4_150_000);
    expect(v("Note 20", "B14")).toBe(250_000);
    expect(v("Note 18", "B24")).toBe(600_000);
    expect(v("Note 21", "B9")).toBe(9_000_000);
    expect(v("Note 21", "B30")).toBe(10_000_000);
    expect(v("Note 22", "B24")).toBe(80_000);
    expect(v("Note 27A", "B16")).toBe(1_800_000);
    const r4 = wb.Sheets["Tableau des Notes R4"];
    expect(r4.A18.v).toBe("NOTE 6");
    expect(r4.C18.v).toBe("X");
  });
});

import { remplissageListeClients, remplissageListeSousTraitants } from "@/lib/ohada/annexes-dgid";
describe("annexes Sen-ETAFI", () => {
  const lignes = [
    { ecritureId: "1", compte: "411100", debit: 1_180_000, credit: 0, tiersId: "c1" }, { ecritureId: "1", compte: "701100", debit: 0, credit: 1_000_000, tiersId: null }, { ecritureId: "1", compte: "443100", debit: 0, credit: 180_000, tiersId: null },
    { ecritureId: "2", compte: "411100", debit: 590_000, credit: 0, tiersId: "c2" }, { ecritureId: "2", compte: "706100", debit: 0, credit: 500_000, tiersId: null }, { ecritureId: "2", compte: "443100", debit: 0, credit: 90_000, tiersId: null },
    { ecritureId: "3", compte: "571000", debit: 200_000, credit: 0, tiersId: null }, { ecritureId: "3", compte: "701100", debit: 0, credit: 200_000, tiersId: null },
    { ecritureId: "4", compte: "621000", debit: 300_000, credit: 0, tiersId: null }, { ecritureId: "4", compte: "401100", debit: 0, credit: 300_000, tiersId: "f1" },
  ];
  const tiers = [{ id: "c1", nom: "Client A", ninea: "111" }, { id: "c2", nom: "Client B", ninea: null }, { id: "f1", nom: "BTP Sous-traitance", ninea: "999" }];
  it("liste des clients au modèle, triée par chiffre d'affaires, avec la part non rattachée", () => {
    const r = remplissageListeClients(lignes, tiers);
    expect(r.nombre).toBe(2);
    expect(r.nonAttribue).toBe(200_000);
    const { fichier, manquants } = remplirClasseur(readFileSync("public/modeles-dgid/liste-clients.xlsx"), [r.remplissage]);
    expect(manquants).toEqual([]);
    const ws = XLSX.read(fichier, { type: "buffer" }).Sheets.Feuil1;
    expect(ws.A4.v).toBe("Ninea");
    expect([ws.A5.v, ws.B5.v, ws.D5.v]).toEqual(["111", "Client A", 1_000_000]);
    expect(ws.B6.v).toBe("Client B");
  });
  it("liste des sous-traitants", () => {
    const r = remplissageListeSousTraitants(lignes, tiers);
    const ws = XLSX.read(remplirClasseur(readFileSync("public/modeles-dgid/liste-sous-traitants.xlsx"), [r.remplissage]).fichier, { type: "buffer" }).Sheets.Feuil1;
    expect([ws.A5.v, ws.B5.v]).toEqual(["999", "BTP Sous-traitance"]);
  });
});
