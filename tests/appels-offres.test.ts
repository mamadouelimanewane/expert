import { describe, expect, it } from "vitest";
import { calculOffreFinanciere, conformite, piecesStandard, scoreGoNoGo, statistiques } from "@/lib/appels-offres/regles";

const auj = new Date("2026-12-17T00:00:00Z");
const limite = new Date("2027-01-15T00:00:00Z");

describe("appels d'offres — conformité", () => {
  it("repère pièces valides, expirant avant la date limite, expirées, manquantes", () => {
    const c = conformite(piecesStandard(), [
      { id: "1", type: "ATTESTATION_FISCALE", libelle: "Quitus", expireLe: new Date("2027-03-01") },
      { id: "2", type: "ATTESTATION_SOCIALE", libelle: "CSS", expireLe: new Date("2027-01-05") },
      { id: "3", type: "INSCRIPTION_ORDRE", libelle: "Ordre", expireLe: new Date("2026-12-01") },
      { id: "4", type: "RCCM", libelle: "RCCM", expireLe: null },
    ], limite, auj);
    const etat = (t: string) => c.lignes.find((l) => l.type === t)!.etat;
    expect([etat("ATTESTATION_FISCALE"), etat("ATTESTATION_SOCIALE"), etat("INSCRIPTION_ORDRE"), etat("RCCM"), etat("NINEA")])
      .toEqual(["VALIDE", "EXPIRE_AVANT_DATE_LIMITE", "EXPIREE", "VALIDE", "MANQUANTE"]);
    expect(c.complet).toBe(false);
  });
});

describe("appels d'offres — go / no-go", () => {
  const conf = conformite([{ libelle: "Quitus", type: "ATTESTATION_FISCALE" }], [{ id: "1", type: "ATTESTATION_FISCALE", libelle: "Quitus", expireLe: null }], limite, auj);
  const refs = [
    { typeMission: "AUDIT", bailleur: "Banque mondiale", annee: 2025, montant: 12e6 },
    { typeMission: "AUDIT", bailleur: "Banque mondiale", annee: 2024, montant: 9e6 },
    { typeMission: "CONSEIL", bailleur: null, annee: 2023, montant: 5e6 },
  ];
  const cvs = [{ nom: "A", titre: "Expert-comptable diplômé", anneesExperience: 15, competences: ["audit de projets", "normes ISA"] }];

  it("dossier solide : GO", () => {
    const r = scoreGoNoGo({ typeMission: "AUDIT", bailleur: "Banque mondiale", dateLimite: limite, criteres: { referencesExigees: 2, expertsCles: [{ profil: "Expert-comptable", anneesMin: 10 }] }, references: refs, cvs, conformiteAdministrative: conf, aujourdHui: auj });
    expect(r.verdict).toBe("GO");
    expect(r.score).toBeGreaterThanOrEqual(90);
  });

  it("aucune référence du type : jamais GO ; date dépassée : NO GO", () => {
    expect(scoreGoNoGo({ typeMission: "INVENTAIRE", bailleur: null, dateLimite: limite, criteres: null, references: refs, cvs, conformiteAdministrative: conf, aujourdHui: auj }).verdict).not.toBe("GO");
    expect(scoreGoNoGo({ typeMission: "AUDIT", bailleur: null, dateLimite: new Date("2026-12-01"), criteres: null, references: refs, cvs, conformiteAdministrative: conf, aujourdHui: auj }).verdict).toBe("NO_GO");
  });
});

describe("appels d'offres — offre financière et statistiques", () => {
  it("calcule honoraires, remise, frais, TVA et marge", () => {
    const o = calculOffreFinanciere({ lignes: [{ profil: "Associé", jours: 5, taux: 400_000, coutJournalier: 150_000 }, { profil: "Auditeur", jours: 20, taux: 150_000, coutJournalier: 60_000 }], fraisRemboursables: 500_000, remisePourcent: 10 });
    expect(o.honorairesBruts).toBe(5_000_000);
    expect(o.honoraires).toBe(4_500_000);
    expect(o.totalHT).toBe(5_000_000);
    expect(o.tva).toBe(900_000);
    expect(o.totalTTC).toBe(5_900_000);
    expect(o.coutInterne).toBe(1_950_000);
    expect(o.tauxMarge).toBe(56.7);
  });

  it("taux de succès sur les offres décidées et écart de prix", () => {
    const s = statistiques([
      { typeMission: "AUDIT", statut: "GAGNE", prixPropose: 10e6, prixGagnant: null },
      { typeMission: "AUDIT", statut: "PERDU", prixPropose: 12e6, prixGagnant: 10e6 },
      { typeMission: "AUDIT", statut: "SOUMIS", prixPropose: 8e6, prixGagnant: null },
      { typeMission: "AUDIT", statut: "VEILLE", prixPropose: null, prixGagnant: null },
    ]);
    expect(s.lignes[0]).toMatchObject({ soumis: 3, gagnes: 1, enAttente: 1, tauxSucces: 50, ecartPrixMoyen: 20 });
    expect(s.tauxGlobal).toBe(50);
  });
});
