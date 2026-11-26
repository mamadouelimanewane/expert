/**
 * Moteur de Relances Clients Intelligentes Multi-Canales
 * & Génération de Liens de Paiement Mobile Money Direct (Wave, Orange, MTN)
 * Conforme AUPSRVE (Procédures Simplifiées de Recouvrement OHADA).
 */

export type NiveauRelance = "NIVEAU_1_RAPPEL" | "NIVEAU_2_FERME" | "NIVEAU_3_MISE_EN_DEMEURE";
export type OperateurMobileMoney = "WAVE" | "ORANGE_MONEY" | "MTN_MOMO" | "MOOV_MONEY";

export interface FactureClientCreance {
  id: string;
  numeroFacture: string;
  clientNom: string;
  clientTelephone: string;
  clientEmail?: string;
  dateEmission: string;
  dateEcheance: string;
  montantTTCXOF: number;
  montantRestantDuXOF: number;
  joursRetard: number;
}

export interface ScenarioRelanceGenere {
  factureId: string;
  clientNom: string;
  niveau: NiveauRelance;
  canalRecommande: "WHATSAPP" | "SMS" | "EMAIL";
  messagePersonnalise: string;
  lienPaiementMobileMoney: string;
  operateurRecommande: OperateurMobileMoney;
  fraisOperateurEstimesXOF: number;
  montantTotalAvecFraisXOF: number;
  baseJuridiqueAupsrve?: string;
  probabiliteEncaissement7JoursPourcent: number;
}

export interface SyntheseRecouvrementMobile {
  totalCreancesXOF: number;
  totalEchuesXOF: number;
  totalNonEchuesXOF: number;
  dsoMoyenJours: number;
  nombreFacturesEchues: number;
  potentielEncaissementRapideXOF: number;
  repartitionParTranche: {
    de1a30Jours: number;
    de31a60Jours: number;
    de61a90Jours: number;
    plus90Jours: number;
  };
}

/**
 * Génère le lien de paiement direct Mobile Money pour une facture donnée
 */
export function genererLienPaiementMobile(
  operateur: OperateurMobileMoney,
  factureId: string,
  montantXOF: number,
  clientNom: string
): { lien: string; fraisEstimes: number } {
  // Wave: 1% plafonné, Orange/MTN: 1% à 1.5%
  let fraisEstimes = Math.round(montantXOF * 0.01);
  if (operateur === "WAVE" && fraisEstimes > 5000) fraisEstimes = 5000;

  const ref = `FAC-${factureId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const nomSafe = encodeURIComponent(clientNom.slice(0, 30));

  let lien = "";
  switch (operateur) {
    case "WAVE":
      lien = `https://pay.wave.com/c/cabinet360?ref=${ref}&amount=${montantXOF}&name=${nomSafe}`;
      break;
    case "ORANGE_MONEY":
      lien = `https://om.orange.com/pay/v2?merchant_id=CAB360&order_id=${ref}&amount=${montantXOF}`;
      break;
    case "MTN_MOMO":
      lien = `https://momo.mtn.com/collect/pay?id=${ref}&amt=${montantXOF}&curr=XOF`;
      break;
    case "MOOV_MONEY":
      lien = `https://moovmoney.com/checkout?ref=${ref}&total=${montantXOF}`;
      break;
  }

  return { lien, fraisEstimes };
}

/**
 * Analyse et génère les scénarios de relance pour un portefeuille de créances
 */
export function genererScenariosRelances(
  creances: FactureClientCreance[],
  dateDuJourISO: string = "2025-05-15"
): ScenarioRelanceGenere[] {
  const aujourdhui = new Date(dateDuJourISO).getTime();

  return creances.map((c) => {
    const echeance = new Date(c.dateEcheance).getTime();
    const joursRetard = Math.max(0, Math.floor((aujourdhui - echeance) / (1000 * 60 * 60 * 24)));

    let niveau: NiveauRelance = "NIVEAU_1_RAPPEL";
    let baseJuridique: string | undefined;
    let proba = 85;

    if (joursRetard > 45) {
      niveau = "NIVEAU_3_MISE_EN_DEMEURE";
      baseJuridique = "Article 1 et 2 de l'Acte Uniforme OHADA portant recouvrement (AUPSRVE) - Injonction de payer";
      proba = 45;
    } else if (joursRetard > 15) {
      niveau = "NIVEAU_2_FERME";
      baseJuridique = "Clause résolutoire et intérêts moratoires de plein droit (Art. 278 AUSCGIE)";
      proba = 70;
    }

    // Sélection opérateur optimisée (Wave par défaut pour les montants modérés, Orange/MTN selon téléphone)
    let operateur: OperateurMobileMoney = "WAVE";
    if (c.clientTelephone.startsWith("+225") || c.clientTelephone.startsWith("07")) {
      operateur = "ORANGE_MONEY";
    } else if (c.clientTelephone.startsWith("+237") || c.clientTelephone.startsWith("+229")) {
      operateur = "MTN_MOMO";
    }

    const { lien, fraisEstimes } = genererLienPaiementMobile(
      operateur,
      c.numeroFacture,
      c.montantRestantDuXOF,
      c.clientNom
    );

    let message = "";
    const montantFmt = c.montantRestantDuXOF.toLocaleString("fr-FR") + " XOF";

    if (niveau === "NIVEAU_1_RAPPEL") {
      message = `Bonjour ${c.clientNom}, sauf erreur de notre part, votre facture N° ${c.numeroFacture} d'un montant de ${montantFmt} est arrivée à échéance. Pour un règlement instantané sans frais, vous pouvez régler par Mobile Money en cliquant ici : ${lien}. Merci de votre confiance !`;
    } else if (niveau === "NIVEAU_2_FERME") {
      message = `Cher(e) ${c.clientNom}, malgré notre précédente relance, votre facture N° ${c.numeroFacture} accuse un retard de ${joursRetard} jours (Reste dû: ${montantFmt}). Merci de régulariser sous 48h via le lien sécurisé suivant : ${lien} pour éviter la suspension de vos services.`;
    } else {
      message = `MISE EN DEMEURE FORMELLE (AUPSRVE OHADA) - À l'attention de la Direction de ${c.clientNom}. Votre facture N° ${c.numeroFacture} (${montantFmt}) est en impayé depuis ${joursRetard} jours. À défaut de règlement immédiat sous 8 jours via ce lien : ${lien}, une requête en injonction de payer sera déposée devant le Tribunal de Commerce compétent.`;
    }

    return {
      factureId: c.id,
      clientNom: c.clientNom,
      niveau,
      canalRecommande: "WHATSAPP",
      messagePersonnalise: message,
      lienPaiementMobileMoney: lien,
      operateurRecommande: operateur,
      fraisOperateurEstimesXOF: fraisEstimes,
      montantTotalAvecFraisXOF: c.montantRestantDuXOF + fraisEstimes,
      baseJuridiqueAupsrve: baseJuridique,
      probabiliteEncaissement7JoursPourcent: proba,
    };
  });
}

/**
 * Calcule la synthèse de recouvrement et l'analyse de balance âgée
 */
export function calculerSyntheseRecouvrement(
  creances: FactureClientCreance[],
  dateDuJourISO: string = "2025-05-15"
): SyntheseRecouvrementMobile {
  const aujourdhui = new Date(dateDuJourISO).getTime();

  let totalCreances = 0;
  let totalEchues = 0;
  let totalNonEchues = 0;
  let nbFacturesEchues = 0;

  const repartition = {
    de1a30Jours: 0,
    de31a60Jours: 0,
    de61a90Jours: 0,
    plus90Jours: 0,
  };

  creances.forEach((c) => {
    totalCreances += c.montantRestantDuXOF;
    const echeance = new Date(c.dateEcheance).getTime();
    const joursRetard = Math.max(0, Math.floor((aujourdhui - echeance) / (1000 * 60 * 60 * 24)));

    if (joursRetard > 0) {
      totalEchues += c.montantRestantDuXOF;
      nbFacturesEchues++;

      if (joursRetard <= 30) repartition.de1a30Jours += c.montantRestantDuXOF;
      else if (joursRetard <= 60) repartition.de31a60Jours += c.montantRestantDuXOF;
      else if (joursRetard <= 90) repartition.de61a90Jours += c.montantRestantDuXOF;
      else repartition.plus90Jours += c.montantRestantDuXOF;
    } else {
      totalNonEchues += c.montantRestantDuXOF;
    }
  });

  // DSO moyen simplifié (jours de chiffre d'affaires en créances)
  const dsoMoyenJours = creances.length > 0 ? Math.round(totalEchues / (totalCreances || 1) * 60) : 30;
  // Potentiel rapide = créances < 60 jours recouvrables par Mobile Money
  const potentielEncaissementRapideXOF = repartition.de1a30Jours + Math.round(repartition.de31a60Jours * 0.7);

  return {
    totalCreancesXOF: totalCreances,
    totalEchuesXOF: totalEchues,
    totalNonEchuesXOF: totalNonEchues,
    dsoMoyenJours,
    nombreFacturesEchues: nbFacturesEchues,
    potentielEncaissementRapideXOF,
    repartitionParTranche: repartition,
  };
}
