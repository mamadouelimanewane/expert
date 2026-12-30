import { describe, expect, it } from "vitest";
import { signatureFichierValide } from "@/lib/whatsapp-media";
import { controlerSoldes } from "@/lib/banque/releve-pdf";

describe("pièces WhatsApp et relevés PDF", () => {
  it("vérifie la signature réelle du fichier", () => {
    expect(signatureFichierValide("application/pdf", Buffer.from("%PDF-1.7"))).toBe(true);
    expect(signatureFichierValide("application/pdf", Buffer.from("<html>"))).toBe(false);
    expect(signatureFichierValide("image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(signatureFichierValide("image/gif", Buffer.from("GIF89a"))).toBe(false);
  });
  it("contrôle les soldes d'un relevé transcrit", () => {
    const lignes = [{ date: "2026-01-02", libelle: "a", reference: "", sens: "IN" as const, montant: 1000 }, { date: "2026-01-03", libelle: "b", reference: "", sens: "OUT" as const, montant: 300 }];
    expect(controlerSoldes({ soldeOuverture: 500, soldeCloture: 1200, lignes })).toEqual({ controle: true, ecart: 0 });
    expect(controlerSoldes({ soldeOuverture: 500, soldeCloture: 1000, lignes }).ecart).toBe(200);
    expect(controlerSoldes({ soldeOuverture: null, soldeCloture: 1000, lignes }).controle).toBe(false);
  });
});

import { exportCSV } from "@/lib/ohada/export-structure";
describe("export structuré des états", () => {
  it("produit un CSV point-virgule avec en-tête d'identification et échappement", () => {
    const l = { code: "AZ", label: "TOTAL ACTIF; IMMOBILISÉ", section: "ACTIF", brutN: 10, amortN: 2, netN: 8, netN1: 5, isTotal: true } as never;
    const csv = exportCSV({ raisonSociale: "SARL Test", nif: "123", rccm: "", pays: "SN", formeJuridique: "SARL", exercice: 2025, debut: "2025-01-01", fin: "2025-12-31", source: "Balance importée" }, { actif: [l], passif: [], resultat: [] });
    expect(csv).toContain("non officiel");
    expect(csv).toContain('BILAN_ACTIF;AZ;"TOTAL ACTIF; IMMOBILISÉ";10;2;8;5;oui');
  });
});
