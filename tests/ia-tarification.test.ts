import { describe, expect, it } from "vitest";
import {
  coutUsd, creditsInclus, creditsPourAppel, creditsTache, masquerNoms, niveauEffectif, prixModele, soldeCredits, TACHES_TYPES,
} from "@/lib/ia/tarification";

describe("tarification IA", () => {
  it("calcule le coût réel d'un appel", () => {
    expect(coutUsd("claude-opus-5", 1_000_000, 0)).toBe(5);
    expect(coutUsd("claude-haiku-5-5", 1_000_000, 1_000_000)).toBeCloseTo(0.6);
  });

  it("rattache un identifiant daté à sa famille et prend le plus cher pour un inconnu", () => {
    expect(prixModele("claude-haiku-5-5-20261001")).toEqual({ entree: 0.1, sortie: 0.5 });
    expect(prixModele("modele-inconnu")).toEqual({ entree: 5, sortie: 25 });
  });

  it("débite au moins un crédit dès qu'un jeton est consommé, zéro sinon", () => {
    expect(creditsPourAppel("claude-haiku-5-5", 10, 10)).toBe(1);
    expect(creditsPourAppel("claude-haiku-5-5", 0, 0)).toBe(0);
    // 8 000 / 3 000 jetons sur Opus 5 : 0,115 $ × 600 × 2 = 138 crédits
    expect(creditsPourAppel("claude-opus-5", 8_000, 3_000)).toBe(138);
  });

  it("une tâche standard ne paie jamais plus que le niveau économique", () => {
    expect(niveauEffectif("standard", "premium")).toBe("economique");
    expect(niveauEffectif("elevee", "premium")).toBe("premium");
  });

  it("les tâches coûtent plus cher au niveau premium qu'au niveau économique", () => {
    const revue = TACHES_TYPES.find((t) => t.id === "revue")!;
    expect(creditsTache(revue, "premium")).toBeGreaterThan(creditsTache(revue, "equilibre"));
    expect(creditsTache(revue, "equilibre")).toBeGreaterThan(creditsTache(revue, "economique"));
  });

  it("crédits inclus selon la formule", () => {
    expect(creditsInclus("STARTER", 3)).toBe(1_000);
    expect(creditsInclus("PRO", 4)).toBe(8_000);
    expect(creditsInclus("PREMIUM", 3)).toBe(60_000);
    expect(creditsInclus("ENTERPRISE", 10)).toBe(250_000);
    expect(creditsInclus("INCONNU", 1)).toBe(1_000);
    expect(soldeCredits(1_000, 500, 1_200)).toBe(300);
  });

  it("masque les noms des tiers et les remet dans la réponse", () => {
    const m = masquerNoms("Facture de Diallo & Fils pour diallo & fils, réglée par Wave", ["Diallo & Fils", "ab"]);
    expect(m.texte).toBe("Facture de [TIERS_1] pour [TIERS_1], réglée par Wave");
    expect(m.restaurer("Relancer [TIERS_1]")).toBe("Relancer Diallo & Fils");
    expect(m.nbMasques).toBe(1);
  });
});
