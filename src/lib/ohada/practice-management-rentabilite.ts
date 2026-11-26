/**
 * Moteur de Practice Management & Analyse de Rentabilité des Missions Cabinet
 * Suivi des temps passés, taux horaire effectif, marge brute et alertes de dérive.
 * Conforme aux normes d'organisation des cabinets d'expertise comptable ONECCA / IFAC.
 */

export type GradeCollaborateur = "ASSOCIE" | "CHEF_DE_MISSION" | "COLLABORATEUR_CONFIRME" | "COLLABORATEUR_JUNIOR" | "STAGIAIRE";

export interface SaisieTempsLigne {
  collaborateurNom: string;
  grade: GradeCollaborateur;
  heuresPassees: number;
  tauxHoraireCoutInterneXOF: number; // Coût horaire chargé du collaborateur
}

export interface MissionCabinetRentabiliteInput {
  missionId: string;
  clientNom: string;
  typeMission: "TENUE_COMPTABLE" | "REVISION_ANNUELLE" | "COMMISSARIAT_AUX_COMPTES" | "CONSEIL_FISCAL" | "GESTION_DE_PAIE";
  exercice: string;
  honorairesFacturesXOF: number;
  budgetHeuresAlloue: number;
  fraisDirectsMissionXOF?: number;
  saisiesTemps: SaisieTempsLigne[];
}

export interface AnalyseRentabiliteMissionResultat {
  missionId: string;
  clientNom: string;
  typeMission: string;
  honorairesFacturesXOF: number;
  totalHeuresPassees: number;
  budgetHeuresAlloue: number;
  ecartHeures: number; // Réel - Budget
  pourcentageConsommationBudget: number;
  coutRevientTotalXOF: number;
  margeBruteXOF: number;
  tauxMargeBrutePourcent: number;
  tauxHoraireMoyenEffectifXOF: number; // Honoraires / Total Heures
  coutHoraireMoyenCabinetXOF: number;  // Coût / Total Heures
  statutRentabilite: "EXCELLENTE" | "CONFORME" | "SOUS_FACTUREE" | "DEFICITAIRE";
  alerteDeriveTemps: boolean;
  propositionAjustementHonoraires?: {
    montantReajusteSuggereXOF: number;
    motif: string;
  };
}

export interface SyntheseCabinetPracticeManagement {
  nombreMissions: number;
  chiffreAffairesTotalXOF: number;
  coutTotalProductionXOF: number;
  margeBruteGlobaleXOF: number;
  tauxMargeGlobalPourcent: number;
  tauxHoraireMoyenCabinetXOF: number;
  totalHeuresCabinet: number;
  missionsDeficitaires: number;
  missionsSousFacturees: number;
}

export const COUTS_HORAIRES_STANDARDS: Record<GradeCollaborateur, number> = {
  ASSOCIE: 50_000,
  CHEF_DE_MISSION: 25_000,
  COLLABORATEUR_CONFIRME: 15_000,
  COLLABORATEUR_JUNIOR: 9_000,
  STAGIAIRE: 4_500,
};

/**
 * Calcule la rentabilité détaillée d'une mission
 */
export function analyserRentabiliteMission(
  input: MissionCabinetRentabiliteInput
): AnalyseRentabiliteMissionResultat {
  const totalHeures = input.saisiesTemps.reduce((s, t) => s + t.heuresPassees, 0);

  const coutTemps = input.saisiesTemps.reduce(
    (s, t) => s + t.heuresPassees * t.tauxHoraireCoutInterneXOF,
    0
  );
  const coutRevientTotal = coutTemps + (input.fraisDirectsMissionXOF || 0);

  const margeBrute = input.honorairesFacturesXOF - coutRevientTotal;
  const tauxMarge = input.honorairesFacturesXOF > 0
    ? Math.round((margeBrute / input.honorairesFacturesXOF) * 100)
    : 0;

  const tauxHoraireEffectif = totalHeures > 0
    ? Math.round(input.honorairesFacturesXOF / totalHeures)
    : 0;

  const coutHoraireMoyen = totalHeures > 0
    ? Math.round(coutRevientTotal / totalHeures)
    : 0;

  const ecartHeures = totalHeures - input.budgetHeuresAlloue;
  const consoBudget = input.budgetHeuresAlloue > 0
    ? Math.round((totalHeures / input.budgetHeuresAlloue) * 100)
    : 100;

  let statut: AnalyseRentabiliteMissionResultat["statutRentabilite"] = "CONFORME";
  if (margeBrute < 0) {
    statut = "DEFICITAIRE";
  } else if (tauxMarge < 25 || ecartHeures > 15) {
    statut = "SOUS_FACTUREE";
  } else if (tauxMarge >= 50) {
    statut = "EXCELLENTE";
  }

  const alerteDerive = ecartHeures > input.budgetHeuresAlloue * 0.15; // Dépassement > 15%

  let propositionAjustement: AnalyseRentabiliteMissionResultat["propositionAjustementHonoraires"];
  if (statut === "DEFICITAIRE" || statut === "SOUS_FACTUREE") {
    // Proposition d'honoraire cible pour garantir 40% de marge brute
    const honoraireCible = Math.round(coutRevientTotal / 0.60);
    propositionAjustement = {
      montantReajusteSuggereXOF: honoraireCible,
      motif: `Dépassement de ${ecartHeures} heures non prévues au budget initial. Avenant recommandé de ${(honoraireCible - input.honorairesFacturesXOF).toLocaleString("fr-FR")} XOF.`,
    };
  }

  return {
    missionId: input.missionId,
    clientNom: input.clientNom,
    typeMission: input.typeMission.replace(/_/g, " "),
    honorairesFacturesXOF: input.honorairesFacturesXOF,
    totalHeuresPassees: totalHeures,
    budgetHeuresAlloue: input.budgetHeuresAlloue,
    ecartHeures,
    pourcentageConsommationBudget: consoBudget,
    coutRevientTotalXOF: coutRevientTotal,
    margeBruteXOF: margeBrute,
    tauxMargeBrutePourcent: tauxMarge,
    tauxHoraireMoyenEffectifXOF: tauxHoraireEffectif,
    coutHoraireMoyenCabinetXOF: coutHoraireMoyen,
    statutRentabilite: statut,
    alerteDeriveTemps: alerteDerive,
    propositionAjustementHonoraires: propositionAjustement,
  };
}

/**
 * Synthèse globale des missions du cabinet
 */
export function calculerSyntheseCabinetPractice(
  analyses: AnalyseRentabiliteMissionResultat[]
): SyntheseCabinetPracticeManagement {
  const nbMissions = analyses.length;
  const caTotal = analyses.reduce((s, a) => s + a.honorairesFacturesXOF, 0);
  const coutTotal = analyses.reduce((s, a) => s + a.coutRevientTotalXOF, 0);
  const margeGlobale = caTotal - coutTotal;
  const tauxMarge = caTotal > 0 ? Math.round((margeGlobale / caTotal) * 100) : 0;

  const totalHeures = analyses.reduce((s, a) => s + a.totalHeuresPassees, 0);
  const tauxHoraireMoyen = totalHeures > 0 ? Math.round(caTotal / totalHeures) : 0;

  const deficitaires = analyses.filter((a) => a.statutRentabilite === "DEFICITAIRE").length;
  const sousFacturees = analyses.filter((a) => a.statutRentabilite === "SOUS_FACTUREE").length;

  return {
    nombreMissions: nbMissions,
    chiffreAffairesTotalXOF: caTotal,
    coutTotalProductionXOF: coutTotal,
    margeBruteGlobaleXOF: margeGlobale,
    tauxMargeGlobalPourcent: tauxMarge,
    tauxHoraireMoyenCabinetXOF: tauxHoraireMoyen,
    totalHeuresCabinet: totalHeures,
    missionsDeficitaires: deficitaires,
    missionsSousFacturees: sousFacturees,
  };
}
