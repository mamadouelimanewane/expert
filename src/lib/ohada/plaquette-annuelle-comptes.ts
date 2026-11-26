/**
 * Moteur de Génération de la Plaquette Annuelle des Comptes & Rapport de Gestion
 * Format de Présentation Professionnelle "Big 4 / Pennylane" conforme SYSCOHADA Révisé.
 * Ratios financiers, SIG pluriannuels, équilibre du bilan (FRNG, BFR, TN), notation bancaire
 * et attestation officielle de l'Expert-Comptable (Norme ISRE 2400 / ONECCA).
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export interface DonneesExerciceComptable {
  annee: number;
  chiffreAffairesXOF: number;
  achatsConsommesXOF: number;
  margeBruteXOF: number;
  servicesExterieursXOF: number;
  valeurAjouteeXOF: number;
  chargesPersonnelXOF: number;
  excedentBrutExploitationEBE_XOF: number;
  dotationsAmortissementsProvisionsXOF: number;
  resultatExploitationXOF: number;
  produitsFinanciersXOF: number;
  chargesFinancieresXOF: number;
  resultatFinancierXOF: number;
  resultatActivitesOrdinairesRAO_XOF: number;
  resultatHorsActivitesOrdinairesHAO_XOF: number;
  impotSurResultatXOF: number;
  resultatNetXOF: number;
  capaciteAutofinancementCAF_XOF: number;
}

export interface BilanStructureSYSCOHADA {
  actifImmobiliseNetXOF: number;
  stocksNetXOF: number;
  creancesClientsNetXOF: number;
  autresCreancesNetXOF: number;
  tresorerieActifXOF: number;
  totalActifXOF: number;

  capitauxPropresXOF: number;
  dettesFinancieresStablesXOF: number;
  dettesFournisseursXOF: number;
  dettesFiscalesSocialesXOF: number;
  tresoreriePassifXOF: number;
  totalPassifXOF: number;
}

export interface ClientPlaquetteInput {
  raisonSociale: string;
  formeJuridique: string;
  nif: string;
  rccm: string;
  pays: string;
  ville: string;
  secteurActivite: string;
  nomCabinetExpert: string;
  nomExpertSignataire: string;
  numeroOrdreExpert: string;
  dateAttestation: string; // YYYY-MM-DD
  historique3Ans: DonneesExerciceComptable[]; // [N-2, N-1, N]
  bilanActuel: BilanStructureSYSCOHADA;
  bilanNMoins1: BilanStructureSYSCOHADA;
}

export interface RatiosFinanciersPlaquette {
  margeEbePct: number;
  margeNettePct: number;
  poidsChargesPersonnelSurVAPct: number;
  rentabiliteCapitauxPropresROE_Pct: number;
  frngXOF: number; // Fonds de Roulement Net Global
  bfrXOF: number; // Besoin en Fonds de Roulement
  tresorerieNetteXOF: number;
  bfrEnJoursDeCA: number;
  rotationClientsJours: number;
  rotationFournisseursJours: number;
  autonomieFinancierePct: number; // CP / Total Bilan
  capaciteRemboursementAnnees: number; // Dettes Fin / EBE
  scoreGlobal: "EXCELLENT" | "BON" | "VIGILANCE" | "DIFFICULTE";
  appreciationGlobale: string;
}

export interface RapportPlaquetteComplet {
  contexte: ClientPlaquetteInput;
  exerciceCloture: number;
  ratiosN: RatiosFinanciersPlaquette;
  evolutionCA_N_vs_NMoins1_Pct: number;
  evolutionResultatNet_Pct: number;
  texteAttestationExpertComptable: string;
  pointsFortsManageriaux: string[];
  axesAmeliorationVigilance: string[];
}

export function calculerRatiosFinanciers(
  donneesN: DonneesExerciceComptable,
  bilanN: BilanStructureSYSCOHADA
): RatiosFinanciersPlaquette {
  const ca = Math.max(1, donneesN.chiffreAffairesXOF);
  const cp = Math.max(1, bilanN.capitauxPropresXOF);
  const totalBilan = Math.max(1, bilanN.totalActifXOF);
  const ebe = donneesN.excedentBrutExploitationEBE_XOF;
  const va = Math.max(1, donneesN.valeurAjouteeXOF);

  // 1. Marges
  const margeEbePct = Math.round((ebe / ca) * 10000) / 100;
  const margeNettePct = Math.round((donneesN.resultatNetXOF / ca) * 10000) / 100;
  const poidsChargesPersonnelSurVAPct = Math.round((donneesN.chargesPersonnelXOF / va) * 10000) / 100;
  const roe = Math.round((donneesN.resultatNetXOF / cp) * 10000) / 100;

  // 2. Équilibre du Bilan
  // FRNG = (Capitaux Propres + Dettes Financières stables) - Actif Immobilisé
  const ressourcesStables = bilanN.capitauxPropresXOF + bilanN.dettesFinancieresStablesXOF;
  const frng = ressourcesStables - bilanN.actifImmobiliseNetXOF;

  // BFR = (Stocks + Créances clients + Autres créances) - (Dettes fournisseurs + Dettes fiscales/sociales)
  const actifCirculantExploitation =
    bilanN.stocksNetXOF + bilanN.creancesClientsNetXOF + bilanN.autresCreancesNetXOF;
  const passifCirculantExploitation =
    bilanN.dettesFournisseursXOF + bilanN.dettesFiscalesSocialesXOF;
  const bfr = actifCirculantExploitation - passifCirculantExploitation;

  // Trésorerie Nette = FRNG - BFR (ou Trésorerie Actif - Trésorerie Passif)
  const tresorerieNette = frng - bfr;

  // Délais de rotation en jours
  const bfrEnJoursDeCA = Math.round((bfr / ca) * 360);
  const rotationClientsJours = Math.round((bilanN.creancesClientsNetXOF / ca) * 360);
  const achats = Math.max(1, donneesN.achatsConsommesXOF);
  const rotationFournisseursJours = Math.round((bilanN.dettesFournisseursXOF / achats) * 360);

  // 3. Solvabilité
  const autonomieFinancierePct = Math.round((bilanN.capitauxPropresXOF / totalBilan) * 10000) / 100;
  const capaciteRemboursement =
    ebe > 0
      ? Math.round((bilanN.dettesFinancieresStablesXOF / ebe) * 10) / 10
      : 99;

  // Scoring
  let score: RatiosFinanciersPlaquette["scoreGlobal"] = "BON";
  let appreciation = "Situation financière globalement équilibrée.";

  if (margeNettePct >= 8 && tresorerieNette > 0 && autonomieFinancierePct >= 35) {
    score = "EXCELLENT";
    appreciation = "Excellente santé financière, trésorerie robuste et structure bilantielle solide.";
  } else if (tresorerieNette < 0 || autonomieFinancierePct < 20 || donneesN.resultatNetXOF < 0) {
    score = "VIGILANCE";
    appreciation = "Points de fragilité identifiés sur la trésorerie ou les fonds propres à surveiller.";
    if (donneesN.resultatNetXOF < 0 && tresorerieNette < 0) {
      score = "DIFFICULTE";
      appreciation = "Tension critique sur l'exploitation et la trésorerie nette.";
    }
  }

  return {
    margeEbePct,
    margeNettePct,
    poidsChargesPersonnelSurVAPct,
    rentabiliteCapitauxPropresROE_Pct: roe,
    frngXOF: frng,
    bfrXOF: bfr,
    tresorerieNetteXOF: tresorerieNette,
    bfrEnJoursDeCA,
    rotationClientsJours,
    rotationFournisseursJours,
    autonomieFinancierePct,
    capaciteRemboursementAnnees: capaciteRemboursement,
    scoreGlobal: score,
    appreciationGlobale: appreciation,
  };
}

export function genererPlaquetteAnnuelle(
  input: ClientPlaquetteInput
): RapportPlaquetteComplet {
  const historique = input.historique3Ans;
  const exerciceCloture = historique[historique.length - 1].annee;
  const donneesN = historique[historique.length - 1];
  const donneesNMoins1 = historique[historique.length - 2] || donneesN;

  const ratiosN = calculerRatiosFinanciers(donneesN, input.bilanActuel);

  // Évolutions
  const evoCA =
    donneesNMoins1.chiffreAffairesXOF > 0
      ? Math.round(
          ((donneesN.chiffreAffairesXOF - donneesNMoins1.chiffreAffairesXOF) /
            donneesNMoins1.chiffreAffairesXOF) *
            10000
        ) / 100
      : 0;

  const evoNet =
    donneesNMoins1.resultatNetXOF !== 0
      ? Math.round(
          ((donneesN.resultatNetXOF - donneesNMoins1.resultatNetXOF) /
            Math.abs(donneesNMoins1.resultatNetXOF)) *
            10000
        ) / 100
      : 0;

  // Attestation selon les normes internationales ISRE 2400 / ONECCA
  const texteAttestation = `En notre qualité d'Expert-Comptable inscrit au tableau de l'Ordre, nous avons effectué la mission de présentation des états financiers annuels de la société ${
    input.raisonSociale
  } (${input.formeJuridique}), comprenant le Bilan, le Compte de Résultat, le Tableau des Flux de Trésorerie et les Notes Annexes arrêtés au 31 décembre ${exerciceCloture}, faisant ressortir un total de bilan de ${input.bilanActuel.totalActifXOF.toLocaleString(
    "fr-FR"
  )} XOF et un résultat net bénéficiaire de ${donneesN.resultatNetXOF.toLocaleString(
    "fr-FR"
  )} XOF. Nos diligences ont été conduites conformément aux normes professionnelles de l'Ordre National des Experts-Comptables et Comptables Agréés (ONECCA) et à la norme internationale ISRE 2400. Sur la base de nos travaux, nous n'avons pas relevé d'anomalies significatives remettant en cause la régularité et la sincérité des comptes au regard du référentiel comptable SYSCOHADA Révisé.`;

  // Points forts & Axes d'amélioration
  const pointsForts: string[] = [];
  const axesAmelioration: string[] = [];

  if (evoCA > 0) {
    pointsForts.push(`Dynamisme commercial : chiffre d'affaires en hausse de ${evoCA}% sur l'exercice.`);
  } else {
    axesAmelioration.push(`Contraction du chiffre d'affaires de ${Math.abs(evoCA)}% par rapport à l'exercice précédent.`);
  }

  if (ratiosN.margeEbePct >= 12) {
    pointsForts.push(`Excellente rentabilité opérationnelle brute : marge d'EBE de ${ratiosN.margeEbePct}%.`);
  } else if (ratiosN.margeEbePct < 5) {
    axesAmelioration.push(`Marge d'EBE sous tension (${ratiosN.margeEbePct}%) : surveiller la maîtrise des charges externes.`);
  }

  if (ratiosN.tresorerieNetteXOF > 0) {
    pointsForts.push(
      `Trésorerie nette positive de ${ratiosN.tresorerieNetteXOF.toLocaleString("fr-FR")} XOF grâce à un FRNG excédentaire par rapport au BFR.`
    );
  } else {
    axesAmelioration.push(
      `Trésorerie nette négative (${ratiosN.tresorerieNetteXOF.toLocaleString("fr-FR")} XOF) : recours aux découverts bancaires et nécessité d'optimiser le recouvrement clients.`
    );
  }

  if (ratiosN.rotationClientsJours > 75) {
    axesAmelioration.push(
      `Délai moyen de règlement clients élevé (${ratiosN.rotationClientsJours} jours de CA) : durcir la politique de relance préventive.`
    );
  } else {
    pointsForts.push(`Gestion du crédit client maîtrisée (${ratiosN.rotationClientsJours} jours de CA).`);
  }

  return {
    contexte: input,
    exerciceCloture,
    ratiosN,
    evolutionCA_N_vs_NMoins1_Pct: evoCA,
    evolutionResultatNet_Pct: evoNet,
    texteAttestationExpertComptable: texteAttestation,
    pointsFortsManageriaux: pointsForts,
    axesAmeliorationVigilance: axesAmelioration,
  };
}
