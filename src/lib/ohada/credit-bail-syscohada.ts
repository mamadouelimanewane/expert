/**
 * Moteur de Retraitement Comptable & Fiscal du Crédit-Bail (Leasing) — SYSCOHADA Révisé
 * Références : AUDCIF Art. 37-38, Décision CNC-OHADA sur le retraitement des contrats de location-financement.
 * Décomposition financière (emprunt équivalent 172x, intérêts 672x), plan d'amortissement économique (284x/6813),
 * tableaux d'échéances et retraitements fiscaux (liasse fiscale Tableau 7/8).
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export type CategorieBienLeasing =
  | "MATERIEL_TRANSPORT"
  | "MATERIEL_INDUSTRIEL"
  | "MATERIEL_INFORMATIQUE"
  | "IMMOBILIER_ENTREPRISE";

export interface ContratCreditBailInput {
  idContrat: string;
  bailleur: string;
  designationBien: string;
  categorieBien: CategorieBienLeasing;
  valeurBienNeufXOF: number;
  dureeContratMois: number;
  periodiciteMois: 1 | 3; // 1 = Mensuel, 3 = Trimestriel
  redevanceHTXOF: number;
  tauxTVAPct: number; // ex: 18%
  depotGarantieXOF: number;
  prixOptionAchatXOF: number;
  dureeAmortissementEconomiqueAns: number;
  tauxInteretAnnuelEstimePct?: number; // Si non renseigné, estimé ou calculé
}

export interface EcheanceFinanciereLeasing {
  numeroPeriode: number;
  moisEcheance: number;
  loyerHTXOF: number;
  tvaXOF: number;
  loyerTTCXOF: number;
  partInteretXOF: number;
  partAmortissementCapitalXOF: number;
  capitalRestantDuFinXOF: number;
}

export interface EcritureSYSCOHADA {
  compte: string;
  libelle: string;
  debitXOF: number;
  creditXOF: number;
  dateOuPeriode: string;
}

export interface AnalyseFiscaleExercice {
  anneeExercice: number;
  redevancesComptabiliseesOuPayeesXOF: number;
  amortissementComptableSYSCOHADAXOF: number;
  interetsComptablesSYSCOHADAXOF: number;
  chargeComptableTotaleXOF: number; // Amortissement + Intérêts
  chargeFiscaleDeductibleXOF: number; // Redevance réelle déductible selon CGI
  reintegrationExtraComptableXOF: number;
  deductionExtraComptableXOF: number;
  impactNetResultatFiscalXOF: number; // Écart temporaire
}

export interface BilanRetraitementCreditBail {
  contrat: ContratCreditBailInput;
  valeurEntreeActifXOF: number;
  tauxPeriodiqueRetenuPct: number;
  tauxActuarielAnnuelPct: number;
  sommeTotaleRedevancesHTXOF: number;
  coutTotalCreditBailHTXOF: number;
  coutFinancierTotalInteretsXOF: number;
  dotationAnnuelleAmortissementXOF: number;
  echeancier: EcheanceFinanciereLeasing[];
  ecrituresEntreeActif: EcritureSYSCOHADA[];
  ecrituresAnnuellePremiereAnnee: EcritureSYSCOHADA[];
  analyseFiscalePremiereAnnee: AnalyseFiscaleExercice;
  recommandationsCAC: string[];
}

/**
 * Calcul approché ou exact du taux actuariel périodique par méthode de dichotomie (TRI).
 * Flux : Valeur Entrée à t=0, puis flux négatifs (-redevance), puis option d'achat en fin.
 */
export function resoudreTauxImplicitePeriodique(
  valeurInitiale: number,
  redevance: number,
  nbPeriodes: number,
  valeurResiduelle: number
): number {
  if (valeurInitiale <= 0 || redevance <= 0 || nbPeriodes <= 0) return 0.005;

  let rBas = 0.0001;
  let rHaut = 0.05; // 5% par période

  for (let iter = 0; iter < 40; iter++) {
    const rMilieu = (rBas + rHaut) / 2;
    // Calcul de la valeur actuelle des flux avec rMilieu
    let va = 0;
    for (let p = 1; p <= nbPeriodes; p++) {
      va += redevance / Math.pow(1 + rMilieu, p);
    }
    va += valeurResiduelle / Math.pow(1 + rMilieu, nbPeriodes);

    if (va > valeurInitiale) {
      rBas = rMilieu;
    } else {
      rHaut = rMilieu;
    }
  }

  return (rBas + rHaut) / 2;
}

export function retraiterCreditBailSYSCOHADA(
  input: ContratCreditBailInput
): BilanRetraitementCreditBail {
  const nbPeriodes = Math.floor(input.dureeContratMois / input.periodiciteMois);
  const periodesParAn = 12 / input.periodiciteMois;

  // Calcul du taux périodique
  let tauxPeriodique: number;
  if (input.tauxInteretAnnuelEstimePct && input.tauxInteretAnnuelEstimePct > 0) {
    tauxPeriodique = (input.tauxInteretAnnuelEstimePct / 100) / periodesParAn;
  } else {
    tauxPeriodique = resoudreTauxImplicitePeriodique(
      input.valeurBienNeufXOF,
      input.redevanceHTXOF,
      nbPeriodes,
      input.prixOptionAchatXOF
    );
  }

  const tauxActuarielAnnuelPct = Math.round(tauxPeriodique * periodesParAn * 10000) / 100;

  // Établissement de l'échéancier financier de la dette équivalente 172
  let capitalRestant = input.valeurBienNeufXOF;
  const echeancier: EcheanceFinanciereLeasing[] = [];
  let coutTotalInterets = 0;

  for (let p = 1; p <= nbPeriodes; p++) {
    const interet = Math.round(capitalRestant * tauxPeriodique);
    let amortissement = input.redevanceHTXOF - interet;

    // Dernier terme d'ajustement
    if (p === nbPeriodes) {
      amortissement = capitalRestant;
    }

    const nouveauCapital = Math.max(0, capitalRestant - amortissement);
    const tva = Math.round((input.redevanceHTXOF * input.tauxTVAPct) / 100);

    echeancier.push({
      numeroPeriode: p,
      moisEcheance: p * input.periodiciteMois,
      loyerHTXOF: input.redevanceHTXOF,
      tvaXOF: tva,
      loyerTTCXOF: input.redevanceHTXOF + tva,
      partInteretXOF: interet,
      partAmortissementCapitalXOF: amortissement,
      capitalRestantDuFinXOF: nouveauCapital,
    });

    coutTotalInterets += interet;
    capitalRestant = nouveauCapital;
  }

  const sommeTotaleRedevancesHTXOF = input.redevanceHTXOF * nbPeriodes;
  const coutTotalCreditBailHTXOF =
    sommeTotaleRedevancesHTXOF + input.prixOptionAchatXOF;

  // Dotation annuelle aux amortissements (durée économique du bien)
  const dureeEco = Math.max(1, input.dureeAmortissementEconomiqueAns);
  const dotationAnnuelleAmortissementXOF = Math.round(
    input.valeurBienNeufXOF / dureeEco
  );

  // Détermination du compte d'actif SYSCOHADA selon la catégorie
  let compteActif = "245";
  let libelleActif = "Matériel de transport pris en crédit-bail";
  let compteAmort = "2845";

  if (input.categorieBien === "MATERIEL_INDUSTRIEL") {
    compteActif = "241";
    libelleActif = "Matériel et outillage industriel en crédit-bail";
    compteAmort = "2841";
  } else if (input.categorieBien === "MATERIEL_INFORMATIQUE") {
    compteActif = "244";
    libelleActif = "Matériel informatique et mobilier en crédit-bail";
    compteAmort = "2844";
  } else if (input.categorieBien === "IMMOBILIER_ENTREPRISE") {
    compteActif = "231";
    libelleActif = "Bâtiments et constructions en crédit-bail";
    compteAmort = "2831";
  }

  // 1. Écritures d'entrée à l'actif (Date de signature / mise à disposition)
  const ecrituresEntreeActif: EcritureSYSCOHADA[] = [
    {
      compte: compteActif,
      libelle: `Entrée ${libelleActif} - ${input.designationBien}`,
      debitXOF: input.valeurBienNeufXOF,
      creditXOF: 0,
      dateOuPeriode: "Mise en service",
    },
    {
      compte: "172",
      libelle: "Emprunts équivalents de crédit-bail (AUDCIF art. 37)",
      debitXOF: 0,
      creditXOF: input.valeurBienNeufXOF,
      dateOuPeriode: "Mise en service",
    },
  ];

  if (input.depotGarantieXOF > 0) {
    ecrituresEntreeActif.push({
      compte: "275",
      libelle: "Dépôts et cautionnements versés au bailleur",
      debitXOF: input.depotGarantieXOF,
      creditXOF: 0,
      dateOuPeriode: "Versement initial",
    });
    ecrituresEntreeActif.push({
      compte: "521",
      libelle: "Banque - Règlement dépôt de garantie",
      debitXOF: 0,
      creditXOF: input.depotGarantieXOF,
      dateOuPeriode: "Versement initial",
    });
  }

  // 2. Écritures sur la première année (12 mois)
  const echeancesAn1 = echeancier.filter((e) => e.moisEcheance <= 12);
  const totalInteretsAn1 = echeancesAn1.reduce((s, e) => s + e.partInteretXOF, 0);
  const totalAmortAn1 = echeancesAn1.reduce((s, e) => s + e.partAmortissementCapitalXOF, 0);
  const totalTvaAn1 = echeancesAn1.reduce((s, e) => s + e.tvaXOF, 0);
  const totalLoyerTTCAn1 = echeancesAn1.reduce((s, e) => s + e.loyerTTCXOF, 0);

  const ecrituresAnnuellePremiereAnnee: EcritureSYSCOHADA[] = [
    {
      compte: "172",
      libelle: "Amortissement financier dette crédit-bail (12 mois)",
      debitXOF: totalAmortAn1,
      creditXOF: 0,
      dateOuPeriode: "Exercice N (Cumul)",
    },
    {
      compte: "672",
      libelle: "Intérêts dans loyers de crédit-bail (Charges financières)",
      debitXOF: totalInteretsAn1,
      creditXOF: 0,
      dateOuPeriode: "Exercice N (Cumul)",
    },
    {
      compte: "4452",
      libelle: "État, TVA récupérable sur redevances",
      debitXOF: totalTvaAn1,
      creditXOF: 0,
      dateOuPeriode: "Exercice N (Cumul)",
    },
    {
      compte: "521",
      libelle: "Banque - Règlements loyers de crédit-bail",
      debitXOF: 0,
      creditXOF: totalLoyerTTCAn1,
      dateOuPeriode: "Exercice N (Cumul)",
    },
    // Dotation aux amortissements comptables
    {
      compte: "6813",
      libelle: `Dotation aux amortissements ${libelleActif}`,
      debitXOF: dotationAnnuelleAmortissementXOF,
      creditXOF: 0,
      dateOuPeriode: "Clôture N",
    },
    {
      compte: compteAmort,
      libelle: `Amortissement ${libelleActif}`,
      debitXOF: 0,
      creditXOF: dotationAnnuelleAmortissementXOF,
      dateOuPeriode: "Clôture N",
    },
  ];

  // 3. Analyse fiscale (Tableau 7 & 8 de la liasse fiscale)
  // Redevance annuelle HT = total payé / déductible fiscalement
  const redevanceAnnuelleHT = echeancesAn1.reduce((s, e) => s + e.loyerHTXOF, 0);
  const chargeComptableTotaleXOF = dotationAnnuelleAmortissementXOF + totalInteretsAn1;

  // En fiscalité OHADA standard :
  // Option fiscale générale : la redevance payée est admise en déduction fiscale,
  // tandis que l'amortissement comptable de l'actif retraité (6813) n'est pas déductible fiscalement
  // (pour éviter un double emploi de déduction).
  const reintegrationExtraComptable = dotationAnnuelleAmortissementXOF;
  const deductionExtraComptable = totalAmortAn1; // Récupération de la part capital de la redevance

  const analyseFiscalePremiereAnnee: AnalyseFiscaleExercice = {
    anneeExercice: 1,
    redevancesComptabiliseesOuPayeesXOF: redevanceAnnuelleHT,
    amortissementComptableSYSCOHADAXOF: dotationAnnuelleAmortissementXOF,
    interetsComptablesSYSCOHADAXOF: totalInteretsAn1,
    chargeComptableTotaleXOF,
    chargeFiscaleDeductibleXOF: redevanceAnnuelleHT,
    reintegrationExtraComptableXOF: reintegrationExtraComptable,
    deductionExtraComptableXOF: deductionExtraComptable,
    impactNetResultatFiscalXOF: chargeComptableTotaleXOF - redevanceAnnuelleHT,
  };

  // Recommandations CAC et conformité
  const recommandationsCAC: string[] = [
    "Vérifier la mention obligatoire dans l'Annexe SYSCOHADA (Note 3A - Immobilisations & Note 14 - Dettes financières).",
    "Veiller à ce que les redevances ne soient pas imputées en compte 623 (Locations) sans retraitement de clôture sous peine d'anomalie significative relevée par le CAC.",
    "Contrôler que la durée d'amortissement économique retenue correspond bien à la durée d'utilité du bien et non à la simple durée juridique du contrat.",
    "S'assurer de la régularisation de la TVA déductible sur les redevances selon les règles de déductibilité du secteur d'activité.",
  ];

  return {
    contrat: input,
    valeurEntreeActifXOF: input.valeurBienNeufXOF,
    tauxPeriodiqueRetenuPct: Math.round(tauxPeriodique * 10000) / 100,
    tauxActuarielAnnuelPct,
    sommeTotaleRedevancesHTXOF,
    coutTotalCreditBailHTXOF,
    coutFinancierTotalInteretsXOF: coutTotalInterets,
    dotationAnnuelleAmortissementXOF,
    echeancier,
    ecrituresEntreeActif,
    ecrituresAnnuellePremiereAnnee,
    analyseFiscalePremiereAnnee,
    recommandationsCAC,
  };
}
