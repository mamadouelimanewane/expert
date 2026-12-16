import { describe, expect, it } from "vitest";
import {
  identifiantFiscalPlausible,
  manquantsAvantEmission,
  manquantsEmetteur,
  tauxTvaAutorise,
  transitionAutorisee,
} from "@/lib/facturation/conformite-dgid";

const cabinet = { nom: "Cabinet Ndiaye & Associés", ninea: "0012345 2G3", rccm: "SN-DKR-2015-B-1234", adresse: "12 rue Carnot", ville: "Dakar", pays: "SN" };
const client = { nom: "Agro Sud SA", adresse: "Route de Rufisque", ninea: "0067890 2V2", subjectToTva: true };
const facture = { taxRate: 18, lines: [{ designation: "Tenue comptable", quantity: 1, unitPrice: 250000 }] };

describe("conformité DGID", () => {
  it("accepte une facture complète", () => {
    expect(manquantsAvantEmission(cabinet, client, facture)).toEqual([]);
  });

  it("liste les mentions manquantes de l'émetteur", () => {
    expect(manquantsEmetteur({ nom: "Cabinet", pays: "SN" })).toEqual(["NINEA du cabinet", "RCCM du cabinet", "Adresse du cabinet"]);
  });

  it("exige le NINEA d'un client assujetti à la TVA", () => {
    expect(manquantsAvantEmission(cabinet, { ...client, ninea: null }, facture)).toContain("NINEA du client (assujetti à la TVA)");
    expect(manquantsAvantEmission(cabinet, { ...client, ninea: null, subjectToTva: false }, facture)).toEqual([]);
  });

  it("refuse un taux de TVA non légal au Sénégal et une exonération non motivée", () => {
    expect(tauxTvaAutorise(18, "SN")).toBe(true);
    expect(tauxTvaAutorise(10, "SN")).toBe(true);
    expect(tauxTvaAutorise(15, "SN")).toBe(false);
    expect(tauxTvaAutorise(19.25, "CM")).toBe(true);
    expect(manquantsAvantEmission(cabinet, client, { ...facture, taxRate: 0 })).toEqual(["Motif de l'exonération de TVA (dans les notes)"]);
    expect(manquantsAvantEmission(cabinet, client, { ...facture, taxRate: 0, notes: "Exonération article 361 CGI" })).toEqual([]);
  });

  it("exige des lignes désignées", () => {
    expect(manquantsAvantEmission(cabinet, client, { taxRate: 18, lines: [] })).toContain("Détail des prestations (au moins une ligne)");
    expect(manquantsAvantEmission(cabinet, client, { taxRate: 18, lines: [{ designation: " ", quantity: 1, unitPrice: 1 }] })).toContain("Désignation de chaque prestation");
  });

  it("interdit de revenir en arrière une fois la facture émise", () => {
    expect(transitionAutorisee("DRAFT", "SENT")).toBe(true);
    expect(transitionAutorisee("SENT", "PAID")).toBe(true);
    expect(transitionAutorisee("SENT", "DRAFT")).toBe(false);
    expect(transitionAutorisee("PAID", "SENT")).toBe(false);
    expect(transitionAutorisee("CANCELLED", "SENT")).toBe(false);
    expect(transitionAutorisee("PAID", "PAID")).toBe(true);
  });

  it("contrôle la forme des identifiants fiscaux", () => {
    expect(identifiantFiscalPlausible("0012345 2G3")).toBe(true);
    expect(identifiantFiscalPlausible("123")).toBe(false);
  });
});
