import { describe, expect, it } from "vitest";
import { soldesDepuisBalance } from "@/lib/compta/balance-dossier";

describe("soldes depuis la balance", () => {
  it("transforme les cumuls en soldes et retire les comptes soldés", () => {
    const r = soldesDepuisBalance([
      { numero: "521", intitule: "Banque", debit: 1000, credit: 400 },
      { numero: "401", intitule: "Fournisseurs", debit: 100, credit: 300 },
      { numero: "471", intitule: "Attente", debit: 50, credit: 50 },
    ] as never);
    expect(r).toEqual([
      { compte: "401", libelle: "Fournisseurs", soldeDebiteur: 0, soldeCrediteur: 200 },
      { compte: "521", libelle: "Banque", soldeDebiteur: 600, soldeCrediteur: 0 },
    ]);
  });
});
