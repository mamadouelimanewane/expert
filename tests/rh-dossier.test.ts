import { describe, expect, it } from "vitest";
import { lireParametresRH } from "@/lib/rh/parametres";
import { atteinteObjectifs, avancementParcours, bilanFormation, documentsAExpiration, ecartsCompetences, grilleVierge, indicateursEffectif, noteGlobale } from "@/lib/rh/dossier";

const P = lireParametresRH({ heuresFormationAnnuelles: 40 });

describe("dossier du collaborateur", () => {
  it("grille d'évaluation et note pondérée", () => {
    const g = grilleVierge(P);
    expect(g).toHaveLength(P.criteresEvaluation.length);
    expect(noteGlobale(g)).toBeNull();
    expect(noteGlobale([{ cle: "a", libelle: "A", poids: 75, note: 4 }, { cle: "b", libelle: "B", poids: 25, note: 2 }, { cle: "c", libelle: "C", poids: 50, note: null }])).toBe(3.5);
    expect(atteinteObjectifs([{ libelle: "x", atteinte: 100 }, { libelle: "y", atteinte: 50 }, { libelle: "z", atteinte: null }])).toBe(75);
  });
  it("écarts de compétences triés", () => {
    const e = ecartsCompetences(P, { TENUE: 3, FISCAL: 1 }, { TENUE: 3, FISCAL: 3, PAIE: 2 });
    expect(e.map((x) => [x.code, x.ecart])).toEqual([["FISCAL", 2], ["PAIE", 2]]);
  });
  it("bilan de formation de l'année", () => {
    const b = bilanFormation(P, [
      { statut: "REALISEE", heures: 14, cout: 150000, debut: new Date("2026-03-01"), fin: new Date("2026-03-02") },
      { statut: "PLANIFIEE", heures: 7, cout: 0, debut: new Date("2026-11-10"), fin: null },
      { statut: "REALISEE", heures: 20, cout: 0, debut: new Date("2025-05-01"), fin: new Date("2025-05-03") },
    ], 2026);
    expect(b).toEqual({ heures: 14, cout: 150000, prevues: 7, objectif: 40, atteinte: 35 });
  });
  it("avancement des parcours et expirations", () => {
    const a = avancementParcours(P.checklistArrivee, { contrat: { le: "x", par: "y" } });
    expect(a.faits).toBe(1);
    expect(a.restants).toHaveLength(P.checklistArrivee.length - 1);
    const d = documentsAExpiration([{ titre: "Titre de séjour", dateExpiration: new Date("2026-03-20") }, { titre: "Diplôme", dateExpiration: null }, { titre: "Permis", dateExpiration: new Date("2027-01-01") }], 30, new Date("2026-03-01"));
    expect(d).toEqual([{ titre: "Titre de séjour", jours: 19 }]);
  });
  it("indicateurs d'effectif", () => {
    const i = indicateursEffectif([
      { dateEmbauche: new Date("2020-01-01"), dateSortie: null },
      { dateEmbauche: new Date("2024-06-01"), dateSortie: new Date("2026-06-30") },
      { dateEmbauche: new Date("2026-09-01"), dateSortie: null },
    ], 10, 300, 2026);
    expect(i).toMatchObject({ effectifDebut: 2, effectifFin: 2, entrees: 1, sorties: 1, rotation: 50 });
    expect(i.absenteisme).toBeCloseTo(1.7, 1);
  });
});
