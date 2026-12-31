import { describe, expect, it } from "vitest";
import { signauxCloture } from "@/lib/cloture/signaux";

const base = { brouillons: 0, soumises: 0, piecesAReclamer: 0, periode: "2025-12", equilibre: { debit: 100, credit: 100 } };
describe("assistant de clôture", () => {
  it("ne signale rien sur un dossier propre", () => {
    expect(signauxCloture({ ...base, soldes: [{ compte: "521", libelle: "Banque", soldeDebiteur: 100, soldeCrediteur: 0 }, { compte: "701", libelle: "Ventes", soldeDebiteur: 0, soldeCrediteur: 100 }] })).toEqual([]);
  });
  it("repère caisse créditrice, compte d'attente et brouillons, bloquants d'abord", () => {
    const r = signauxCloture({ ...base, brouillons: 3, piecesAReclamer: 2, soldes: [
      { compte: "571", libelle: "Caisse", soldeDebiteur: 0, soldeCrediteur: 50 },
      { compte: "471", libelle: "Attente", soldeDebiteur: 20, soldeCrediteur: 0 },
      { compte: "701", libelle: "Ventes", soldeDebiteur: 0, soldeCrediteur: 100 },
    ] });
    expect(r.map((x) => x.code)).toEqual(["BROUILLONS", "ATTENTE", "CAISSE", "PIECES"]);
    expect(r.find((x) => x.code === "PIECES")?.qui).toBe("CLIENT");
  });
});
