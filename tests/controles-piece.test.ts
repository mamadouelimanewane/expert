import { describe, expect, it } from "vitest";
import { clesDoublon, controlerPiece } from "@/lib/ocr/controles-piece";

const ctx = { sens: "achat" as const, aujourdhui: "2026-12-16" };
const propre = {
  fournisseur: "SENELEC",
  numero: "F-2026-118",
  date: "05/12/2026",
  devise: "FCFA",
  totalHT: 100000,
  tva: 18000,
  totalTTC: 118000,
  lignes: [{ designation: "Consommation", montant: 80000 }, { designation: "Abonnement", montant: 20000 }],
  confiance: { fournisseur: "haute", numero: "haute", date: "haute", montants: "haute" } as const,
  champsIllisibles: [],
};

describe("contrôles automatiques d'une pièce lue", () => {
  it("déclare prête une facture cohérente et complète", () => {
    const r = controlerPiece(propre, ctx);
    expect(r.verdict).toBe("PRETE");
    expect(r.motifs).toEqual([]);
  });

  it("bloque une pièce sans montant", () => {
    expect(controlerPiece({ ...propre, totalTTC: 0, totalHT: 0, tva: 0, lignes: [] }, ctx).verdict).toBe("BLOQUEE");
  });

  it("détecte HT + TVA ≠ TTC et un taux de TVA inhabituel", () => {
    const r = controlerPiece({ ...propre, totalTTC: 128000 }, ctx);
    expect(r.verdict).toBe("A_VERIFIER");
    expect(r.motifs.join(" ")).toMatch(/ne fait pas le TTC/);
    expect(controlerPiece({ ...propre, tva: 15000, totalTTC: 115000 }, ctx).motifs.join(" ")).toMatch(/Taux de TVA inhabituel/);
  });

  it("détecte une somme de lignes qui ne fait pas le total", () => {
    const r = controlerPiece({ ...propre, lignes: [{ montant: 50000 }, { montant: 20000 }] }, ctx);
    expect(r.motifs.join(" ")).toMatch(/somme des lignes/);
  });

  it("signale date future, manuscrit incertain, illisible, sens absent et doublon", () => {
    const r = controlerPiece(
      { ...propre, date: "05/02/2027", manuscrite: true, confiance: { ...propre.confiance, montants: "moyenne" }, champsIllisibles: ["numero"] },
      { aujourdhui: "2026-12-16", doublons: 1 },
    );
    const texte = r.motifs.join(" | ");
    expect(texte).toMatch(/futur/);
    expect(texte).toMatch(/manuscrite/);
    expect(texte).toMatch(/Illisible : numero/);
    expect(texte).toMatch(/achat ou d'une vente/);
    expect(texte).toMatch(/doublon/);
  });

  it("n'exige pas de numéro sur un simple reçu", () => {
    expect(controlerPiece({ ...propre, document: "recu", numero: "" }, ctx).verdict).toBe("PRETE");
  });

  it("refuse une devise étrangère sans la confirmer", () => {
    expect(controlerPiece({ ...propre, devise: "EUR" }, ctx).motifs.join(" ")).toMatch(/Devise étrangère/);
  });

  it("produit des clés de doublon stables malgré la casse et les accents", () => {
    expect(clesDoublon({ fournisseur: "Sénélec", numero: "f-2026-118", date: "05/12/2026", totalTTC: "118 000" })).toEqual(clesDoublon({ fournisseur: "SENELEC", numero: "F 2026 118", date: "2026-12-05", totalTTC: 118000 }));
  });
});
