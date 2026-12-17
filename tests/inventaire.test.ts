import { describe, expect, it } from "vitest";
import { comptesImmobilisation, lireListeTheorique, rapprocherImmobilisations, rapprocherStocks, valeurNette, type Comptage, type Immobilisation } from "@/lib/inventaire/rapprochement";

const date = new Date("2026-12-31T00:00:00Z");
const immo = (o: Partial<Immobilisation>): Immobilisation => ({ code: "IM-1", libelle: "Bien", categorie: "Matériel informatique", valeur: 1_000_000, dateAcquisition: new Date("2024-12-31T00:00:00Z"), dateMiseEnService: null, dureeAns: 4, valeurResiduelle: 0, localisation: "Siège", statut: "TO_VERIFY", ...o });
const vu = (o: Partial<Comptage>): Comptage => ({ code: "IM-1", libelle: null, quantite: 1, site: "Siège", emplacement: null, etat: "BON", equipe: "A", compteur: "Awa", ...o });

describe("inventaire des immobilisations", () => {
  it("valeur nette en linéaire", () => {
    expect(valeurNette(immo({}), date).vnc).toBe(500_000);
    expect(valeurNette(immo({ dureeAns: null }), date).vnc).toBe(1_000_000);
  });

  it("trouvés, manquants avec écriture de sortie, non inscrits, hors service, localisation", () => {
    const r = rapprocherImmobilisations(
      [immo({ code: "IM-1" }), immo({ code: "IM-2", libelle: "Camion", categorie: "Matériel de transport", valeur: 20_000_000, dureeAns: 5 }), immo({ code: "IM-3", localisation: "Usine" })],
      [vu({ code: "im-1 " }), vu({ code: "IM-3", site: "Siège", etat: "HORS_SERVICE" }), vu({ code: "IM-9", libelle: "Climatiseur" })],
      date,
    );
    expect(r.trouves.map((t) => t.immo.code)).toEqual(["IM-1", "IM-3"]);
    expect(r.trouves.find((t) => t.immo.code === "IM-3")!.ecartLocalisation).toBe(true);
    expect(r.manquants[0].immo.code).toBe("IM-2");
    const e = r.manquants[0].ecriture.lignes;
    expect(e.map((l) => l.compte)).toEqual(["2845", "812", "245"]);
    expect(e.reduce((s, l) => s + l.debit, 0)).toBe(e.reduce((s, l) => s + l.credit, 0));
    expect(r.nonInscrits.map((n) => n.code)).toEqual(["IM-9"]);
    expect(r.horsService).toHaveLength(1);
    expect(r.tauxCouverture).toBe(66.7);
    expect(comptesImmobilisation("Mobilier de bureau").brut).toBe("2444");
  });
});

describe("inventaire des stocks", () => {
  it("écarts valorisés et double comptage", () => {
    const r = rapprocherStocks(
      [{ code: "A1", libelle: "Ciment", quantite: 100, coutUnitaire: 5_000 }, { code: "B2", libelle: "Fer", quantite: 50, coutUnitaire: 8_000 }, { code: "C3", libelle: "Sable", quantite: 10, coutUnitaire: 1_000 }],
      [vu({ code: "A1", quantite: 95, equipe: "A" }), vu({ code: "A1", quantite: 95, equipe: "B" }), vu({ code: "B2", quantite: 52, equipe: "A" }), vu({ code: "B2", quantite: 50, equipe: "B" }), vu({ code: "Z9", quantite: 3 })],
      true,
    );
    const a1 = r.lignes.find((l) => l.code === "A1")!;
    expect([a1.compte, a1.ecart, a1.valeurEcart, a1.recomptage]).toEqual([95, -5, -25_000, false]);
    expect(r.lignes.find((l) => l.code === "B2")!.recomptage).toBe(true);
    expect(r.nonComptes).toBe(1);
    expect(r.horsListe.map((h) => h.code)).toEqual(["Z9"]);
    expect(r.valeurTheorique).toBe(910_000);
  });

  it("lit une liste collée depuis un tableur", () => {
    const { articles, rejets } = lireListeTheorique("Code;Libellé;Qté;Coût\nA1;Ciment;100;5 000\nB2;Fer;50,5;8000;Dépôt 2\nmauvaise ligne");
    expect(articles).toHaveLength(2);
    expect(articles[1]).toMatchObject({ quantite: 50.5, coutUnitaire: 8000, site: "Dépôt 2" });
    expect(rejets).toEqual([4]);
  });
});
