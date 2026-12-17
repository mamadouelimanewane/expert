import { describe, expect, it } from "vitest";
import { appliquerMemoire, cleLibelle, memoireFiable, sensDepuisComptes } from "@/lib/imputation/memoire";

const ecriture = {
  libelle: "Paiement marchand — SENELEC · 771234567",
  debit: { numero: "471000", intitule: "Compte d'attente" },
  credit: { numero: "582100", intitule: "Wave" },
  indice: 0.3,
  justification: "Paiement non reconnu",
  pieceAttendue: true,
};
const memoire = { debitCompte: "605200", debitIntitule: "Électricité", creditCompte: "582100", creditIntitule: "Wave", validations: 2, corrections: 0 };

describe("mémoire d'imputation", () => {
  it("donne la même clé à deux libellés qui ne diffèrent que par les numéros", () => {
    expect(cleLibelle("Paiement marchand — SENELEC · 771234567 ref TX9981A")).toBe(cleLibelle("PAIEMENT MARCHAND SENELEC 770001122 réf. AB12"));
    expect(cleLibelle("Transfert de Moussa Diop")).toBe("moussa diop");
    expect(cleLibelle("123 456")).toBe("");
  });

  it("lit le sens sur les comptes de trésorerie", () => {
    expect(sensDepuisComptes("605200", "582100")).toBe("sortie");
    expect(sensDepuisComptes("582100", "701100")).toBe("entree");
    expect(sensDepuisComptes("585100", "582100")).toBeNull();
  });

  it("remplace la contrepartie du 471 par le compte appris, sans toucher la trésorerie", () => {
    const r = appliquerMemoire(ecriture, "sortie", memoire);
    expect(r.memoire).toBe(true);
    expect(r.debit.numero).toBe("605200");
    expect(r.credit.numero).toBe("582100");
    expect(r.indice).toBeCloseTo(0.8);
    expect(r.justification).toMatch(/2 validations/);
  });

  it("applique au crédit pour une entrée", () => {
    const entree = { ...ecriture, debit: { numero: "582100", intitule: "Wave" }, credit: { numero: "701100", intitule: "Ventes" } };
    const r = appliquerMemoire(entree, "entree", { ...memoire, creditCompte: "758000", creditIntitule: "Produits divers" });
    expect(r.credit.numero).toBe("758000");
    expect(r.debit.numero).toBe("582100");
  });

  it("ignore une mémoire plus souvent corrigée que confirmée ou restée en attente", () => {
    expect(memoireFiable({ ...memoire, validations: 1, corrections: 2 })).toBe(false);
    expect(appliquerMemoire(ecriture, "sortie", { ...memoire, debitCompte: "471000" }).memoire).toBe(false);
    expect(appliquerMemoire(ecriture, "sortie", undefined).memoire).toBe(false);
  });
});
