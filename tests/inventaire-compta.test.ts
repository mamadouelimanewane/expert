import { describe, expect, it } from "vitest";
import { lignesInventaire } from "@/lib/compta/inventaire";
import { controlerEcriture, contrepasser } from "@/lib/compta/journal";

describe("écritures d'inventaire", () => {
  it("produit des écritures valides et refuse les comptes incohérents", () => {
    for (const [t, c] of [["CCA", "622000"], ["PCA", "706100"], ["FNP", "605100"], ["FAE", "706100"], ["CAP", "661100"]] as const) {
      const r = lignesInventaire(t, c, 150000, "Régularisation");
      expect(r.erreur).toBeUndefined();
      expect(controlerEcriture({ date: "2027-12-31", libelle: "x", journal: "OD", lignes: r.lignes }, [], ["OD"])).toEqual([]);
      expect(controlerEcriture({ date: "2028-01-01", libelle: "x", journal: "OD", lignes: contrepasser(r.lignes) }, [], ["OD"])).toEqual([]);
    }
    expect(lignesInventaire("CCA", "622000", 100, "x").lignes[0].compte).toBe("476000");
    expect(lignesInventaire("PCA", "622000", 100, "x").erreur).toBeTruthy();
    expect(lignesInventaire("CAP", "622000", 100, "x").erreur).toBeTruthy();
  });
});
