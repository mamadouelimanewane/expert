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
