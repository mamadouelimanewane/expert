import { describe, expect, it } from "vitest";
import { codeForme, impositionEffective, echeanceSuccursale, FORMES_JURIDIQUES } from "@/lib/formes/catalogue";
import { eligibiliteCgu, calculCgu, alerteSeuilCgu, smtPossible, syntheseRegistre, registreCsv } from "@/lib/formes/cgu";
import { controleQuoteParts, repartitionQuotePart, capital, affectationCoop, resultatDepuisEcritures } from "@/lib/formes/groupements";

describe("Formes juridiques", () => {
  it("normalise les formes et applique l'option pour l'IS", () => {
    expect(codeForme("SARL U")).toBe("SUARL");
    expect(codeForme("Scoop")).toBe("SCOOPS");
    expect(codeForme("g.i.e.")).toBe("GIE");
    expect(codeForme("inconnue")).toBeNull();
    expect(impositionEffective("GIE", false).regime).toBe("TRANSPARENCE");
    expect(impositionEffective("GIE", true).regime).toBe("IS_OPTION");
    expect(impositionEffective("SA", true).regime).toBe("IS");
    expect(FORMES_JURIDIQUES.ASSOCIATION.referentiel).toBe("SYCEBNL");
  });
  it("calcule l'échéance d'une succursale", () => {
    const e = echeanceSuccursale("2025-03-01", new Date("2026-12-19"));
    expect(e?.echeance.toISOString().slice(0, 10)).toBe("2027-03-01");
    expect(e).toMatchObject({ depasse: false, proche: true });
  });
});

describe("CGU et entreprenant", () => {
  it("contrôle l'éligibilité et calcule la contribution", () => {
    expect(eligibiliteCgu({ personnePhysique: false, chiffreAffairesTTC: 1 }).eligible).toBe(false);
    expect(eligibiliteCgu({ personnePhysique: true, professionNonCommerciale: true, chiffreAffairesTTC: 1 }).motifs[0]).toMatch(/non commerciales/);
    expect(eligibiliteCgu({ personnePhysique: true, chiffreAffairesTTC: 50_000_000 }).eligible).toBe(true);
    expect(eligibiliteCgu({ personnePhysique: true, chiffreAffairesTTC: 50_000_001 }).eligible).toBe(false);
    expect(calculCgu(20_000_000, "NEGOCE")).toMatchObject({ montant: 400_000, parTrimestre: 100_000 });
    expect(calculCgu(20_000_000, "SERVICES").montant).toBe(1_000_000);
    expect(alerteSeuilCgu(30_000_000, 6).niveau).toBe("PROJECTION_DEPASSE");
    expect(alerteSeuilCgu(10_000_000, 3).niveau).toBe("PROCHE");
    expect(smtPossible(35_000_000, "SERVICES")).toBe(false);
  });
  it("résume le registre des recettes et des achats", () => {
    const m = [{ date: "2027-01-05", sens: "RECETTE", montant: 100 }, { date: "2027-01-20", sens: "ACHAT", montant: 30 }, { date: "2027-03-02", sens: "RECETTE", montant: 50 }, { date: "2026-12-31", sens: "RECETTE", montant: 999 }];
    const s = syntheseRegistre(m, 2027);
    expect(s).toMatchObject({ recettes: 150, achats: 30, solde: 120, moisAvecActivite: 3 });
    expect(s.parMois[2].cumul).toBe(120);
    expect(registreCsv(m).split("\n")[1]).toMatch(/^2026-12-31;Recette/);
  });
});

describe("GIE et coopératives", () => {
  const m = (nom: string, quotePart: number, parts = 0, valeurPart = 0, partsLiberees = 0) => ({ id: nom, nom, quotePart, parts, valeurPart, partsLiberees });
  it("répartit le résultat d'un GIE selon les quotes-parts", () => {
    const r = repartitionQuotePart(1_000_001, [m("A", 33.33), m("B", 33.33), m("C", 33.34)]);
    expect(r.controle.ok).toBe(true);
    expect(r.lignes.reduce((t, l) => t + l.montant, 0)).toBe(1_000_001);
    expect(controleQuoteParts([m("A", 50), m("B", 40)]).message).toMatch(/90 %/);
    expect(repartitionQuotePart(-900, [m("A", 50), m("B", 50)]).lignes[0].montant).toBe(-450);
  });
  it("affecte l'excédent d'une coopérative : réserves, intérêts, ristournes", () => {
    const membres = [m("A", 0, 10, 10_000, 10), m("B", 0, 10, 10_000, 5)];
    expect(capital(membres)).toMatchObject({ souscrit: 200_000, libere: 150_000, nonLibere: 50_000 });
    const r = affectationCoop(1_000_000, membres, { A: 300, B: 100 }, { reservePct: 20, tauxInteretParts: 5, ristournePct: 50 });
    expect(r.reserve).toBe(200_000);
    expect(r.interets.map((i) => i.montant)).toEqual([5_000, 2_500]);
    expect(r.ristournes.map((x) => x.montant)).toEqual([297_188, 99_063]);
    expect(r.reserve + 7_500 + 297_188 + 99_063 + r.report).toBe(1_000_000);
    expect(affectationCoop(-5, membres, {}, { reservePct: 20, tauxInteretParts: 5, ristournePct: 50 }).erreur).toMatch(/Déficit/);
  });
  it("tire le résultat des écritures, HAO compris", () => {
    const r = resultatDepuisEcritures([{ debitCompte: "521", creditCompte: "701", montant: 1000 }, { debitCompte: "601", creditCompte: "521", montant: 400 }, { debitCompte: "891", creditCompte: "441", montant: 100 }, { debitCompte: "521", creditCompte: "841", montant: 50 }]);
    expect(r).toEqual({ produits: 1050, charges: 500, resultat: 550 });
  });
});
