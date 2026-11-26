/**
 * Moteur d'Évaluation Actuarielle des Indemnités de Fin de Carrière (IFC) & Engagements de Retraite
 * Références : SYSCOHADA Révisé Art. 48, Note 16 des annexes, Norme IAS 19 (Unités de Crédit Projetées - PUC).
 * Conventions collectives UEMOA / CEMAC (Interprofessionnelle, Banques, BTP, Mines).
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export type CategorieSalarie = "CADRE" | "AGENT_MAITRISE" | "EMPLOYE_OUVRIER";
export type TypeConventionCollective =
  | "INTERPROFESSIONNELLE_GENERALE"
  | "BANQUES_ASSURANCES"
  | "BTP"
  | "MINES";

export interface SalarieIFCInput {
  id: string;
  matricule: string;
  nomPrenom: string;
  categorie: CategorieSalarie;
  ageActuel: number;
  ancienneteAnnees: number;
  salaireBrutMensuelXOF: number;
  departVolontaireOuMiseRetraite?: "DEPART_VOLONTAIRE" | "MISE_A_LA_RETRAITE";
}

export interface HypothesesActuariellesInput {
  pays: string;
  anneeInventaire: number;
  conventionCollective: TypeConventionCollective;
  ageRetraiteLegal: number; // ex: 60 ou 62 ans
  tauxActualisationAnnuelPct: number; // ex: 6.8% (Bons/Obligations du Trésor UEMOA)
  tauxRevalorisationSalarialeAnnuelPct: number; // ex: 2.5% inflation/hausse salariale
  tauxRotationPersonnelMoyenPct: number; // ex: 3.5% annuel
  optionProvisionnementBilanciel: boolean; // true = Compte 194 au bilan, false = Note 16 hors bilan
}

export interface ResultatIndividuelSalarieIFC {
  salarie: SalarieIFCInput;
  anneesRestantesAvantRetraite: number;
  ancienneteALaRetraite: number;
  salaireProjeteFinCarriereMensuelXOF: number;
  indemniteProjeteeALaRetraiteXOF: number;
  indemniteAcquiseProrataXOF: number;
  probabilitePresencePct: number;
  facteurActualisation: number;
  valeurActuelleProbableDBO_XOF: number; // Valeur Actuelle de l'Obligation (Compte 194)
  coutServiceRenduAnnuelXOF: number; // Current Service Cost (Charge de l'exercice)
}

export interface EcritureSYSCOHADAIFC {
  compte: string;
  libelle: string;
  debitXOF: number;
  creditXOF: number;
  dateOuExercice: string;
}

export interface TableauNote16LiasseSYSCOHADA {
  obligationDebutExerciceXOF: number;
  coutDesServicesRendusExerciceXOF: number;
  coutFinancierInteretXOF: number; // Désactualisation
  indemnitesPayeesExerciceXOF: number;
  ecartsActuarielsExerciceXOF: number;
  obligationClotureExerciceXOF: number; // DBO finale
}

export interface BilanActuarielIFC {
  contexte: HypothesesActuariellesInput;
  effectifTotal: number;
  ageMoyenAnnees: number;
  ancienneteMoyenneAnnees: number;
  masseSalarialeMensuelleXOF: number;
  totalValeurActuelleObligationDBO_XOF: number;
  totalCoutServiceRenduAnnuelXOF: number;
  totalCoutFinancierInteretXOF: number;
  detailsSalaries: ResultatIndividuelSalarieIFC[];
  tableauNote16SYSCOHADA: TableauNote16LiasseSYSCOHADA;
  ecrituresComptablesCloture: EcritureSYSCOHADAIFC[];
  recommandationsCAC: string[];
}

/**
 * Calcul du barème d'indemnité conventionnelle de fin de carrière en pourcentage
 * par année d'ancienneté selon les conventions collectives d'Afrique de l'Ouest/Centrale.
 */
export function calculerTauxIndemniteConventionnelle(
  anciennete: number,
  categorie: CategorieSalarie,
  convention: TypeConventionCollective
): number {
  // Barème par tranches d'ancienneté cumulées
  // Exemple convention interprofessionnelle générale :
  // 1 à 5 ans : 30% par an
  // 6 à 10 ans : 35% par an (40% pour cadres)
  // au-delà de 10 ans : 40% par an (45% pour cadres)
  let multiplicateurConvention = 1.0;
  if (convention === "BANQUES_ASSURANCES") multiplicateurConvention = 1.35;
  if (convention === "MINES") multiplicateurConvention = 1.25;
  if (convention === "BTP") multiplicateurConvention = 1.1;

  let totalMois = 0;
  const t1 = Math.min(5, Math.max(0, anciennete));
  const t2 = Math.min(5, Math.max(0, anciennete - 5));
  const t3 = Math.max(0, anciennete - 10);

  const tauxT1 = 0.30;
  const tauxT2 = categorie === "CADRE" ? 0.40 : 0.35;
  const tauxT3 = categorie === "CADRE" ? 0.45 : 0.40;

  totalMois = t1 * tauxT1 + t2 * tauxT2 + t3 * tauxT3;
  return totalMois * multiplicateurConvention;
}

export function evaluerIndemnitesFinCarriere(
  salaries: SalarieIFCInput[],
  hypotheses: HypothesesActuariellesInput,
  provisionExercicePrecedentXOF = 0
): BilanActuarielIFC {
  const detailsSalaries: ResultatIndividuelSalarieIFC[] = [];
  let totalDBO = 0;
  let totalServiceCost = 0;
  let cumulAge = 0;
  let cumulAnc = 0;
  let totalMasseSalariale = 0;

  const rActualisation = hypotheses.tauxActualisationAnnuelPct / 100;
  const gInflation = hypotheses.tauxRevalorisationSalarialeAnnuelPct / 100;
  const tTurnover = hypotheses.tauxRotationPersonnelMoyenPct / 100;

  for (const sal of salaries) {
    cumulAge += sal.ageActuel;
    cumulAnc += sal.ancienneteAnnees;
    totalMasseSalariale += sal.salaireBrutMensuelXOF;

    const anneesRestantes = Math.max(0, hypotheses.ageRetraiteLegal - sal.ageActuel);
    const ancienneteRetraite = sal.ancienneteAnnees + anneesRestantes;

    // 1. Projection du salaire à la retraite : S_fin = S_actuel * (1 + g)^n
    const salaireProjete = Math.round(
      sal.salaireBrutMensuelXOF * Math.pow(1 + gInflation, anneesRestantes)
    );

    // 2. Indemnité conventionnelle totale projetée à la date de départ
    const nbMoisIndemnite = calculerTauxIndemniteConventionnelle(
      ancienneteRetraite,
      sal.categorie,
      hypotheses.conventionCollective
    );
    const indemniteProjeteeRetraite = Math.round(salaireProjete * nbMoisIndemnite);

    // 3. Prorata temporis (Unité de crédit projetée acquise)
    const ratioAcquis =
      ancienneteRetraite > 0
        ? Math.min(1, sal.ancienneteAnnees / ancienneteRetraite)
        : 1;
    const indemniteAcquise = Math.round(indemniteProjeteeRetraite * ratioAcquis);

    // 4. Probabilité de présence à la retraite : (1 - turnover)^n
    const probaPresence = Math.pow(1 - tTurnover, anneesRestantes);

    // 5. Facteur d'actualisation financière : 1 / (1 + r)^n
    const facteurActu = 1 / Math.pow(1 + rActualisation, anneesRestantes);

    // 6. Valeur Actuelle de l'Obligation (DBO)
    const dboIndividuelle = Math.round(indemniteAcquise * probaPresence * facteurActu);

    // 7. Coût des services rendus (Service Cost annuel)
    const serviceCostIndividuel =
      sal.ancienneteAnnees > 0
        ? Math.round(dboIndividuelle / sal.ancienneteAnnees)
        : Math.round(dboIndividuelle);

    totalDBO += dboIndividuelle;
    totalServiceCost += serviceCostIndividuel;

    detailsSalaries.push({
      salarie: sal,
      anneesRestantesAvantRetraite: anneesRestantes,
      ancienneteALaRetraite: ancienneteRetraite,
      salaireProjeteFinCarriereMensuelXOF: salaireProjete,
      indemniteProjeteeALaRetraiteXOF: indemniteProjeteeRetraite,
      indemniteAcquiseProrataXOF: indemniteAcquise,
      probabilitePresencePct: Math.round(probaPresence * 10000) / 100,
      facteurActualisation: Math.round(facteurActu * 10000) / 10000,
      valeurActuelleProbableDBO_XOF: dboIndividuelle,
      coutServiceRenduAnnuelXOF: serviceCostIndividuel,
    });
  }

  const effectif = Math.max(1, salaries.length);
  const ageMoyen = Math.round((cumulAge / effectif) * 10) / 10;
  const ancMoyenne = Math.round((cumulAnc / effectif) * 10) / 10;

  // Coût financier d'intérêt (Interest Cost) sur la provision initiale
  const coutFinancierInteret = Math.round(provisionExercicePrecedentXOF * rActualisation);

  // Tableau Note 16 SYSCOHADA (Variation de l'obligation de retraite)
  const tableauNote16: TableauNote16LiasseSYSCOHADA = {
    obligationDebutExerciceXOF: provisionExercicePrecedentXOF,
    coutDesServicesRendusExerciceXOF: totalServiceCost,
    coutFinancierInteretXOF: coutFinancierInteret,
    indemnitesPayeesExerciceXOF: 0,
    ecartsActuarielsExerciceXOF: Math.max(
      0,
      totalDBO - (provisionExercicePrecedentXOF + totalServiceCost + coutFinancierInteret)
    ),
    obligationClotureExerciceXOF: totalDBO,
  };

  // Écritures comptables de clôture SYSCOHADA
  const ecrituresComptablesCloture: EcritureSYSCOHADAIFC[] = [];
  const variationDotationNet = Math.max(0, totalDBO - provisionExercicePrecedentXOF);

  if (hypotheses.optionProvisionnementBilanciel && variationDotationNet > 0) {
    ecrituresComptablesCloture.push({
      compte: "6914",
      libelle: "Dotations aux provisions pour risques et charges (Indemnités de départ retraite)",
      debitXOF: variationDotationNet,
      creditXOF: 0,
      dateOuExercice: `Clôture ${hypotheses.anneeInventaire}`,
    });
    ecrituresComptablesCloture.push({
      compte: "194",
      libelle: "Provisions pour pensions et obligations similaires (AUDCIF Art. 48)",
      debitXOF: 0,
      creditXOF: variationDotationNet,
      dateOuExercice: `Clôture ${hypotheses.anneeInventaire}`,
    });
  }

  // Recommandations Commissaire aux Comptes (CAC)
  const recommandationsCAC: string[] = [
    "Mention obligatoire dans la Note 16 des Annexes SYSCOHADA précisant le taux d'actualisation de référence et les hypothèses de rotation du personnel.",
    "En cas de provisionnement bilantiel (compte 194), s'assurer que la dotation d'exploitation (6914) est fiscalement réintégrée au résultat fiscal si la législation nationale ne l'admet pas en déduction avant le paiement effectif.",
    "Revoir annuellement les hypothèses actuarielles (taux de rendement des obligations souveraines UEMOA et table d'espérance de vie).",
    "Pour les entreprises de plus de 50 salariés, formaliser un rapport actuariel indépendant certifiant le respect de la méthode PUC (Projected Unit Credit).",
  ];

  return {
    contexte: hypotheses,
    effectifTotal: salaries.length,
    ageMoyenAnnees: ageMoyen,
    ancienneteMoyenneAnnees: ancMoyenne,
    masseSalarialeMensuelleXOF: totalMasseSalariale,
    totalValeurActuelleObligationDBO_XOF: totalDBO,
    totalCoutServiceRenduAnnuelXOF: totalServiceCost,
    totalCoutFinancierInteretXOF: coutFinancierInteret,
    detailsSalaries,
    tableauNote16SYSCOHADA: tableauNote16,
    ecrituresComptablesCloture,
    recommandationsCAC,
  };
}
