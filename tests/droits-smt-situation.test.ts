import { describe, it, expect } from "vitest";
import { motifRefus, lireDroits } from "@/lib/compta/droits";
import { etatSMT, lignesSMT, RUBRIQUES_SMT } from "@/lib/compta/smt";
import { bilanSynthetique, compteResultatSynthetique } from "@/lib/compta/situation";

describe("Droits par dossier", () => {
  const d = lireDroits({ validation: ["u1"], separationTaches: true });
  it("liste vide = règle par rôle ; liste remplie = seuls les cochés ; l'administrateur passe toujours", () => {
    expect(motifRefus(d, { id: "u2", role: "COLLABORATOR" }, "saisie")).toBeNull();
    expect(motifRefus(d, { id: "u2", role: "EXPERT" }, "validation")).toMatch(/habilité/);
    expect(motifRefus(d, { id: "u9", role: "ADMIN" }, "validation")).toBeNull();
  });
  it("séparation des tâches : l'auteur ne valide pas sa propre écriture", () => {
    expect(motifRefus(d, { id: "u1", role: "EXPERT" }, "validation", "u1")).toMatch(/Séparation/);
    expect(motifRefus(d, { id: "u1", role: "EXPERT" }, "validation", "u3")).toBeNull();
  });
});

describe("Système minimal de trésorerie", () => {
  it("recettes et dépenses par rubrique, résultat avec variation des créances", () => {
    const rub = (c: string) => RUBRIQUES_SMT.find((r) => r.code === c)!;
    const l = [
      ...lignesSMT(rub("VENTES_MARCH"), "CAISSE", 500000, "ventes").map((x) => ({ ...x, ecritureId: "e1" })),
      ...lignesSMT(rub("LOYERS"), "BANQUE", 100000, "loyer").map((x) => ({ ...x, ecritureId: "e2" })),
      ...lignesSMT(rub("INVEST"), "BANQUE", 200000, "machine").map((x) => ({ ...x, ecritureId: "e3" })),
    ];
    const e = etatSMT(l, 50000, { debut: 0, fin: 30000 }, { debut: 0, fin: 0 });
    expect(e.recettesExploitation).toBe(500000);
    expect(e.depensesExploitation).toBe(100000);
    expect(e.resultat).toBe(430000);
    expect(e.tresorerieCloture).toBe(250000);
  });
});

describe("Situation intermédiaire", () => {
  it("compte de résultat et bilan équilibré", () => {
    const l = [{ compte: "701100", debit: 0, credit: 1000 }, { compte: "601100", debit: 400, credit: 0 }, { compte: "521100", debit: 600, credit: 0 }, { compte: "101000", debit: 0, credit: 300 }, { compte: "211000", debit: 300, credit: 0 }];
    expect(compteResultatSynthetique(l).resultat).toBe(600);
    const b = bilanSynthetique(l);
    expect(b.totalActif).toBe(900);
    expect(b.totalPassif).toBe(900);
  });
});
