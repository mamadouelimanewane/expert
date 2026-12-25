import { describe, expect, it } from "vitest";
import { historiqueDepuisEcritures, suggererCompte } from "@/lib/compta/apprentissage";

describe("imputation qui apprend", () => {
  const ecritures = [{ id: "1", libelle: "Facture Senelec janvier" }, { id: "2", libelle: "Facture Senelec février" }, { id: "3", libelle: "Loyer bureau janvier" }, { id: "4", libelle: "Orange internet" }];
  const lignes = [
    { ecritureId: "1", compte: "605200", tiersId: null }, { ecritureId: "1", compte: "401100", tiersId: "sen" },
    { ecritureId: "2", compte: "605200", tiersId: null }, { ecritureId: "2", compte: "401100", tiersId: "sen" },
    { ecritureId: "3", compte: "622200", tiersId: null }, { ecritureId: "3", compte: "401100", tiersId: "bail" },
    { ecritureId: "4", compte: "628100", tiersId: null }, { ecritureId: "4", compte: "401100", tiersId: "ora" },
  ];
  const h = historiqueDepuisEcritures(lignes, ecritures);
  it("propose le compte habituel du tiers", () => {
    expect(suggererCompte(h, { tiersId: "sen", classe: "6" })[0]).toMatchObject({ compte: "605200" });
  });
  it("propose d'après le libellé", () => {
    expect(suggererCompte(h, { libelle: "Loyer bureau mars" })[0].compte).toBe("622200");
    expect(suggererCompte(h, { libelle: "rien de connu" })).toEqual([]);
  });
});
