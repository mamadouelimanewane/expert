import { describe, expect, it } from "vitest";
import { genererEtatsFinanciers } from "@/lib/ohada/syscohada-engine";
import { concordance, donneesLiasseDepuisEtats, feuillesLiasse, resultatDeBalance } from "@/lib/ohada/liasse-dossier";

const B = (numero: string, debit: number, credit: number) => ({ numero, intitule: numero, debit, credit });

describe("liasse du dossier", () => {
  const balance = [B("101000", 0, 10_000_000), B("241000", 6_000_000, 0), B("521000", 8_000_000, 0), B("401000", 0, 2_000_000), B("701000", 0, 5_000_000), B("601000", 3_000_000, 0)];
  const etats = genererEtatsFinanciers(balance, []);
  const liasse = donneesLiasseDepuisEtats(etats, { raisonSociale: "Témoin", nif: "123", exercice: 2026, pays: "SN" });
  it("reprend les totaux réels des états, sans montant inventé", () => {
    expect(liasse.bilan.totalActifXOF).toBe(14_000_000);
    expect(liasse.bilan.totalPassifXOF).toBe(14_000_000);
    expect(liasse.compteDeRésultat.résultatNetXOF).toBe(2_000_000);
    expect(liasse.compteDeRésultat.chiffreAffairesXOF).toBe(5_000_000);
  });
  it("contrôle la concordance balance ↔ états ↔ liasse", () => {
    const c = concordance(etats, liasse, resultatDeBalance(balance));
    expect(c.every((x) => x.ok)).toBe(true);
    const faux = concordance(etats, { ...liasse, bilan: { ...liasse.bilan, totalActifXOF: 1 } }, resultatDeBalance(balance));
    expect(faux.find((x) => x.regle.startsWith("Totaux"))!.ok).toBe(false);
  });
  it("signale une balance déséquilibrée et un compte hors référentiel", () => {
    const e = genererEtatsFinanciers([...balance, B("999999", 100, 0)], []);
    const c = concordance(e, donneesLiasseDepuisEtats(e, { raisonSociale: "", nif: "", exercice: 2026, pays: "SN" }), 0);
    expect(c.find((x) => x.regle === "Balance équilibrée")!.ok).toBe(false);
  });
  it("produit le classeur : identification, états, concordance, balance", () => {
    const f = feuillesLiasse({ identification: { raisonSociale: "Témoin", nif: "123", rccm: "", pays: "SN", adresse: "", exercice: 2026, debut: "2026-01-01", fin: "2026-12-31", source: "test" }, etats, concordance: concordance(etats, liasse, 2_000_000), balance, notes: [{ numero: "3A", titre: "Immobilisations", lignes: [{ libelle: "Matériel", n: 6_000_000, n1: 0 }] }] });
    expect(f.map((x) => x.nom)).toEqual(["Identification", "Bilan actif", "Bilan passif", "Compte de résultat", "Notes annexes", "Concordance", "Balance"]);
    expect(f.find((x) => x.nom === "Balance")!.lignes.length).toBe(balance.length + 1);
  });
});
