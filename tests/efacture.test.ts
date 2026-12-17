import { describe, expect, it } from "vitest";
import { empreinte, lireUbl, totaux, verifierMentions, versUbl, type FactureEfacture } from "@/lib/efacture/senegal";

const facture: FactureEfacture = {
  numero: "FAC-2026-012", dateEmission: "2026-12-10", dateEcheance: "2027-01-09",
  emetteur: { nom: "Cabinet Test & Associés", ninea: "005123456", rccm: "SN-DKR-2020-B-1", adresse: "Rue 10, Plateau", ville: "Dakar", pays: "SN" },
  client: { nom: "Sénégal Distribution SA", ninea: "007654321", adresse: "Zone industrielle", ville: "Dakar", pays: "SN", assujettiTva: true },
  lignes: [{ designation: "Tenue comptable — décembre", quantite: 1, prixUnitaireHT: 250_000 }, { designation: "Déclarations sociales", quantite: 2, prixUnitaireHT: 25_000 }],
  tauxTva: 18,
};

describe("facture électronique Sénégal", () => {
  it("calcule les totaux et vérifie les mentions", () => {
    expect(totaux(facture)).toEqual({ ht: 300_000, tva: 54_000, ttc: 354_000 });
    expect(verifierMentions(facture).conforme).toBe(true);
    const sansNinea = verifierMentions({ ...facture, emetteur: { ...facture.emetteur, ninea: "" }, client: { ...facture.client, ninea: null } });
    expect(sansNinea.erreurs).toHaveLength(2);
  });

  it("produit un UBL relisible et une empreinte stable", () => {
    const xml = versUbl(facture);
    expect(xml).toContain("<cbc:ID>FAC-2026-012</cbc:ID>");
    expect(xml).toContain("Cabinet Test &amp; Associés");
    expect(empreinte(xml)).toBe(empreinte(versUbl(facture)));
    const lue = lireUbl(xml);
    expect(lue).toMatchObject({ avoir: false, numero: "FAC-2026-012", date: "2026-12-10", ht: 300_000, tva: 54_000, ttc: 354_000 });
    expect(lue?.fournisseur.nom).toBe("Cabinet Test & Associés");
    expect(lue?.fournisseur.ninea).toBe("005123456");
    expect(lue?.client.nom).toBe("Sénégal Distribution SA");
  });

  it("gère les avoirs", () => {
    const xml = versUbl({ ...facture, type: "AVOIR", numero: "AV-1", factureOrigine: "FAC-2026-012" });
    expect(xml).toContain("<CreditNote");
    expect(lireUbl(xml)?.avoir).toBe(true);
    expect(verifierMentions({ ...facture, type: "AVOIR" }).conforme).toBe(false);
  });
});
