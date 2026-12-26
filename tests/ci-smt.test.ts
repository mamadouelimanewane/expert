import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { bilanCI, compteResultatCI, detailChargesCI, DETAIL_CHARGES_CI } from "@/lib/ohada/ci-smt";
import { classeurSmtCI } from "@/lib/ohada/ci-smt-classeur";

const B = (numero: string, debit: number, credit: number) => ({ numero, debit, credit });
// Ouverture : caisse 300 000, clients 100 000, fournisseurs 50 000, capital 350 000.
const ouverture = [B("571000", 300_000, 0), B("411000", 100_000, 0), B("401000", 0, 50_000), B("101000", 0, 350_000)];
// Clôture : ventes 2 000 000 (clients finaux 250 000), achats 900 000 (fournisseurs 120 000), transports 50 000,
// loyers 200 000, patente 30 000, dotation 40 000 sur un matériel de 400 000, stock final 60 000.
const balance = [
  B("101000", 0, 350_000), B("244100", 400_000, 0), B("284410", 0, 40_000), B("311000", 60_000, 0),
  B("411000", 250_000, 0), B("401000", 0, 120_000), B("571000", 720_000, 0), B("521000", 0, 80_000),
  B("701100", 0, 2_000_000), B("601100", 900_000, 0), B("603100", 0, 60_000), B("611000", 50_000, 0),
  B("622200", 200_000, 0), B("641200", 30_000, 0), B("681300", 40_000, 0),
];
const id = { raisonSociale: "Boutique d'Adjamé", adresse: "Adjamé, Abidjan", ncc: "1234567A", rccm: "CI-ABJ-2024-A-1", formeJuridique: "SARL", debut: new Date("2026-01-01T00:00:00Z"), fin: new Date("2026-12-31T00:00:00Z"), finPrecedent: new Date("2025-12-31T00:00:00Z"), dureeMois: 12 };

describe("SMT Côte d'Ivoire", () => {
  it("bilan en masses équilibré, découvert bancaire au passif", () => {
    const b = bilanCI(balance);
    expect(b.TD).toBe(80_000);
    expect(b.TB).toBe(0);
    expect(b.IM).toBe(360_000);
    expect(b.CI).toBe(840_000);
    expect(b.AZ).toBe(b.PZ);
    expect(b.ecartNonPresente).toBe(0);
    expect(b.masses.avoirNet).toBe(b.CA + b.CI);
  });
  it("compte de résultat : encaissements corrigés de l'en-cours commercial, résultat = résultat comptable", () => {
    const cr = compteResultatCI(balance, bilanCI(balance), bilanCI(ouverture));
    expect(cr.MV).toBe(1_850_000); // 2 000 000 − (250 000 − 100 000)
    expect(cr.RA).toBe(830_000); // 900 000 − (120 000 − 50 000)
    expect(cr.RF).toBe(60_000);
    expect(cr.RG).toBe(80_000); // en-cours net 130 000 − 50 000
    expect(cr.resultat).toBe(840_000);
  });
  it("détail des charges : comptes et sous-totaux de l'imprimé", () => {
    const d = detailChargesCI(balance);
    const ligne = (ref: string) => d.lignes.find((l) => l.ref === ref)?.montant;
    expect(ligne("601 100")).toBe(900_000);
    expect(ligne("RA")).toBe(900_000);
    expect(ligne("603 100")).toBe(-60_000);
    expect(ligne("RI")).toBe(50_000);
    expect(ligne("622 200")).toBe(200_000);
    expect(ligne("RK")).toBe(30_000);
    expect(ligne("RS")).toBe(40_000);
    expect(d.nonVentile).toBe(0);
    expect(DETAIL_CHARGES_CI.filter((l) => "total" in l).length).toBe(15);
  });
  it("classeur : feuilles de l'imprimé et contrôles sans anomalie", () => {
    const { fichier, controles } = classeurSmtCI({ id, balance, ouverture, immobilisations: [{ compte: "244000", designation: "IM1 Ordinateur", miseEnService: new Date("2026-01-01T00:00:00Z"), taux: 10, brut: 400_000, amortOuverture: 0, dotation: 40_000, sortie: false, prixCession: null }], emprunts: [] });
    expect(controles).toEqual([]);
    const wb = XLSX.read(fichier, { type: "buffer" });
    expect(wb.SheetNames).toEqual(["Page de garde", "FIRD", "Bilan", "Compte de résultat", "Tableau 2 Immobilisations", "Tableau 3 Emprunts", "Etat complementaire", "Controles"]);
    const bilan = XLSX.utils.sheet_to_json<(string | number)[]>(wb.Sheets.Bilan, { header: 1 });
    expect(bilan.find((l) => l[0] === "AZ")?.[2]).toBe(bilan.find((l) => l[0] === "AZ")?.[5]);
    expect(bilan.find((l) => l[0] === "AO")?.[2]).toBe(350_000);
    expect(bilan.find((l) => l[0] === "CB")?.[2]).toBe(0);
  });
});
