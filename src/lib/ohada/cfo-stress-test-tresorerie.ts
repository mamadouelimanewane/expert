/**
 * Moteur CFO Virtuel & Stress-Test de Trésorerie Dynamique (Agicap-style)
 * Simulation de scénarios de crise (retard client majeur, choc de devise USD/XOF, investissement CapEx)
 * Calcul du Cash Runway, du point de rupture et recommandations narratives.
 */

export interface FluxHebdomadairePrevu {
  semaine: string; // ex: "S1", "S2"
  dateDebut: string;
  encaissementsAttendusXOF: number;
  decaissementsAttendusXOF: number;
  partDecaissementsEnDevisesUSD?: number; // Part soumise au risque de change
}

export interface StressTestScenarioParametres {
  soldeInitialXOF: number;
  seuilSecuriteMinimumXOF: number;
  // Paramètres de stress
  retardClientMajeurMontantXOF: number; // Montant décalé
  retardClientNombreSemaines: number;   // Décalage en semaines
  hausseCoursDeviseUSDPercent: number;  // ex: 10 (+10% sur les achats en devises)
  investissementImmediatCapexXOF: number; // Achat d'équipement imprévu
  recrutementMasseSalarialeMensuelleXOF: number; // Coût mensuel chargé supplémentaire
}

export interface SemaineSimulationResultat {
  semaine: string;
  soldeDebutXOF: number;
  encaissementsAjustesXOF: number;
  decaissementsAjustesXOF: number;
  fluxNetXOF: number;
  soldeFinXOF: number;
  enAlerteDecouvert: boolean;
  enDessousSeuilSecurite: boolean;
}

export interface StressTestSimulationRapport {
  soldeInitialXOF: number;
  soldeFinalPrevuXOF: number;
  soldeLePlusBasXOF: number;
  semainePointBas: string;
  semaineRuptureCash: string | null; // S si passage en négatif, sinon null
  cashRunwaySemaines: number;
  impactRetardClientXOF: number;
  surcoutDeviseForexXOF: number;
  impactCapexEtSalairesXOF: number;
  deficitTresorerieMaxXOF: number; // Montant de facilité de caisse à demander
  recommandationsCfoNarratives: string[];
  projectionSemaines: SemaineSimulationResultat[];
}

/**
 * Exécute la simulation de stress-test dynamique sur 12 semaines
 */
export function executerStressTestTresorerie(
  fluxBase: FluxHebdomadairePrevu[],
  parametres: StressTestScenarioParametres
): StressTestSimulationRapport {
  let soldeCourant = parametres.soldeInitialXOF - parametres.investissementImmediatCapexXOF;
  let soldePlusBas = soldeCourant;
  let semainePointBas = fluxBase[0]?.semaine || "S1";
  let semaineRupture: string | null = soldeCourant < 0 ? fluxBase[0]?.semaine || "S1" : null;

  let totalSurcoutForex = 0;
  const projection: SemaineSimulationResultat[] = [];

  // Décalage du client majeur
  const montantRetard = parametres.retardClientMajeurMontantXOF;
  const semDecalage = parametres.retardClientNombreSemaines;

  fluxBase.forEach((f, idx) => {
    let encaissement = f.encaissementsAttendusXOF;
    let decaissement = f.decaissementsAttendusXOF;

    // 1. Impact Retard Client
    if (idx < semDecalage && montantRetard > 0) {
      // Déduction pendant les premières semaines
      encaissement = Math.max(0, encaissement - Math.round(montantRetard / semDecalage));
    } else if (idx === semDecalage && montantRetard > 0) {
      // Récupération différée
      encaissement += montantRetard;
    }

    // 2. Impact Forex sur achats en USD
    if (f.partDecaissementsEnDevisesUSD && f.partDecaissementsEnDevisesUSD > 0 && parametres.hausseCoursDeviseUSDPercent > 0) {
      const surcout = Math.round(f.partDecaissementsEnDevisesUSD * (parametres.hausseCoursDeviseUSDPercent / 100));
      decaissement += surcout;
      totalSurcoutForex += surcout;
    }

    // 3. Impact Recrutement (réparti par semaine: salaire mensuel / 4)
    if (parametres.recrutementMasseSalarialeMensuelleXOF > 0) {
      decaissement += Math.round(parametres.recrutementMasseSalarialeMensuelleXOF / 4);
    }

    const soldeDebut = soldeCourant;
    const fluxNet = encaissement - decaissement;
    soldeCourant += fluxNet;

    if (soldeCourant < soldePlusBas) {
      soldePlusBas = soldeCourant;
      semainePointBas = f.semaine;
    }

    if (soldeCourant < 0 && !semaineRupture) {
      semaineRupture = f.semaine;
    }

    projection.push({
      semaine: f.semaine,
      soldeDebutXOF: soldeDebut,
      encaissementsAjustesXOF: encaissement,
      decaissementsAjustesXOF: decaissement,
      fluxNetXOF: fluxNet,
      soldeFinXOF: soldeCourant,
      enAlerteDecouvert: soldeCourant < 0,
      enDessousSeuilSecurite: soldeCourant < parametres.seuilSecuriteMinimumXOF,
    });
  });

  const deficitMax = soldePlusBas < 0 ? Math.abs(soldePlusBas) : 0;
  const runway = semaineRupture ? projection.findIndex((p) => p.semaine === semaineRupture) : projection.length;

  // Recommandations narratives du CFO Virtuel
  const recommandations: string[] = [];

  if (semaineRupture) {
    recommandations.push(
      `ALERTE RUPTURE : Votre trésorerie passe en négatif dès la semaine ${semaineRupture}. Un besoin de financement court terme de ${deficitMax.toLocaleString("fr-FR")} XOF est nécessaire.`
    );
  } else if (soldePlusBas < parametres.seuilSecuriteMinimumXOF) {
    recommandations.push(
      `VIGILANCE SEUIL : Le solde descend sous le seuil de sécurité en semaine ${semainePointBas} (${soldePlusBas.toLocaleString("fr-FR")} XOF).`
    );
  } else {
    recommandations.push(
      `RÉSILIENCE VALIDÉE : Votre structure de trésorerie résiste aux chocs simulés avec un point bas positif de ${soldePlusBas.toLocaleString("fr-FR")} XOF.`
    );
  }

  if (parametres.retardClientMajeurMontantXOF > 0) {
    recommandations.push(
      `Plan d'action Créance : Mettre en place un encaissement par acomptes échelonnés ou un escompte d'effet pour combler le décalage de ${parametres.retardClientMajeurMontantXOF.toLocaleString("fr-FR")} XOF.`
    );
  }

  if (totalSurcoutForex > 0) {
    recommandations.push(
      `Couverture Forex : Le renchérissement du Dollar USD génère un surcoût de ${totalSurcoutForex.toLocaleString("fr-FR")} XOF. Prévoir une couverture à terme (Forward) auprès de votre banque partenaire.`
    );
  }

  if (parametres.investissementImmediatCapexXOF > 0) {
    recommandations.push(
      `Financement CapEx : Privilégier un crédit-bail / leasing amortissable sur 36 mois plutôt qu'un autofinancement direct de ${parametres.investissementImmediatCapexXOF.toLocaleString("fr-FR")} XOF.`
    );
  }

  return {
    soldeInitialXOF: parametres.soldeInitialXOF,
    soldeFinalPrevuXOF: soldeCourant,
    soldeLePlusBasXOF: soldePlusBas,
    semainePointBas,
    semaineRuptureCash: semaineRupture,
    cashRunwaySemaines: runway,
    impactRetardClientXOF: parametres.retardClientMajeurMontantXOF,
    surcoutDeviseForexXOF: totalSurcoutForex,
    impactCapexEtSalairesXOF: parametres.investissementImmediatCapexXOF + parametres.recrutementMasseSalarialeMensuelleXOF,
    deficitTresorerieMaxXOF: deficitMax,
    recommandationsCfoNarratives: recommandations,
    projectionSemaines: projection,
  };
}
