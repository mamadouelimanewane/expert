import { describe, it, expect } from "vitest";
import {
  analyserRentabiliteMission,
  calculerSyntheseCabinetPractice,
  COUTS_HORAIRES_STANDARDS,
  type MissionCabinetRentabiliteInput,
} from "@/lib/ohada/practice-management-rentabilite";

describe("Pack 26: Practice Management & Rentabilité des Missions Cabinet", () => {
  it("calcule avec exactitude la rentabilité d'une mission avec forte marge", () => {
    const missionAudit: MissionCabinetRentabiliteInput = {
      missionId: "mis-01",
      clientNom: "BANQUE DU FLEUVE SA",
      typeMission: "COMMISSARIAT_AUX_COMPTES",
      exercice: "2024",
      honorairesFacturesXOF: 15_000_000,
      budgetHeuresAlloue: 180,
      saisiesTemps: [
        {
          collaborateurNom: "Mamadou Dia",
          grade: "ASSOCIE",
          heuresPassees: 30,
          tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.ASSOCIE, // 50 000 * 30 = 1 500 000
        },
        {
          collaborateurNom: "Awa Ndiaye",
          grade: "CHEF_DE_MISSION",
          heuresPassees: 70,
          tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.CHEF_DE_MISSION, // 25 000 * 70 = 1 750 000
        },
        {
          collaborateurNom: "Ibrahima Fall",
          grade: "COLLABORATEUR_CONFIRME",
          heuresPassees: 60,
          tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.COLLABORATEUR_CONFIRME, // 15 000 * 60 = 900 000
        },
      ],
    };

    const res = analyserRentabiliteMission(missionAudit);
    // Total heures: 160h (Budget 180h -> conforme)
    expect(res.totalHeuresPassees).toBe(160);
    expect(res.ecartHeures).toBe(-20);
    expect(res.coutRevientTotalXOF).toBe(4_150_000);
    expect(res.margeBruteXOF).toBe(10_850_000);
    expect(res.tauxMargeBrutePourcent).toBe(72); // ~72%
    expect(res.statutRentabilite).toBe("EXCELLENTE");
    expect(res.alerteDeriveTemps).toBe(false);
  });

  it("détecte une dérive d'heures et propose un avenant d'honoraires", () => {
    const missionTenue: MissionCabinetRentabiliteInput = {
      missionId: "mis-02",
      clientNom: "PME COMMERCE IMPORT",
      typeMission: "TENUE_COMPTABLE",
      exercice: "2024",
      honorairesFacturesXOF: 2_400_000, // 200k/mois
      budgetHeuresAlloue: 80,
      saisiesTemps: [
        {
          collaborateurNom: "Marie Traoré",
          grade: "COLLABORATEUR_CONFIRME",
          heuresPassees: 120, // 40h de dépassement !
          tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.COLLABORATEUR_CONFIRME, // 15 000 * 120 = 1 800 000
        },
        {
          collaborateurNom: "Awa Ndiaye",
          grade: "CHEF_DE_MISSION",
          heuresPassees: 30, // 25 000 * 30 = 750 000
          tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.CHEF_DE_MISSION,
        },
      ],
    };

    const res = analyserRentabiliteMission(missionTenue);
    // Coût total: 1 800 000 + 750 000 = 2 550 000 XOF
    // Honoraires: 2 400 000 XOF -> Déficit de 150 000 XOF
    expect(res.totalHeuresPassees).toBe(150);
    expect(res.coutRevientTotalXOF).toBe(2_550_000);
    expect(res.margeBruteXOF).toBe(-150_000);
    expect(res.statutRentabilite).toBe("DEFICITAIRE");
    expect(res.alerteDeriveTemps).toBe(true);
    expect(res.propositionAjustementHonoraires).toBeDefined();
    expect(res.propositionAjustementHonoraires?.montantReajusteSuggereXOF).toBeGreaterThan(2_400_000);
  });

  it("calcule la synthèse globale des missions du cabinet", () => {
    const analyses = [
      analyserRentabiliteMission({
        missionId: "1",
        clientNom: "Client A",
        typeMission: "CONSEIL_FISCAL",
        exercice: "2024",
        honorairesFacturesXOF: 5_000_000,
        budgetHeuresAlloue: 50,
        saisiesTemps: [
          { collaborateurNom: "Admin", grade: "ASSOCIE", heuresPassees: 20, tauxHoraireCoutInterneXOF: 50_000 },
        ],
      }),
      analyserRentabiliteMission({
        missionId: "2",
        clientNom: "Client B",
        typeMission: "GESTION_DE_PAIE",
        exercice: "2024",
        honorairesFacturesXOF: 1_000_000,
        budgetHeuresAlloue: 40,
        saisiesTemps: [
          { collaborateurNom: "Collab", grade: "COLLABORATEUR_JUNIOR", heuresPassees: 80, tauxHoraireCoutInterneXOF: 15_000 },
        ],
      }),
    ];

    const synthese = calculerSyntheseCabinetPractice(analyses);
    expect(synthese.nombreMissions).toBe(2);
    expect(synthese.chiffreAffairesTotalXOF).toBe(6_000_000);
    expect(synthese.missionsDeficitaires).toBe(1); // Mission 2 a coûté 1 200 000 pour 1 000 000
  });
});
