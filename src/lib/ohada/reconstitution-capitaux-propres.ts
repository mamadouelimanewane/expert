/**
 * Moteur de Reconstitution des Capitaux Propres & Procédure d'Alerte — AUSCGIE Art. 664 & Art. 371
 * Détection du péril de capitaux propres inférieurs à la moitié du capital social,
 * calcul du calendrier légal impératif (4 mois / 2 exercices), sanctions pénales (Art. 890),
 * simulation des 4 scénarios de restructuration financière du haut de bilan et rédaction des résolutions d'AGE.
 * Moteur TypeScript pur, 0 dépendance externe.
 */

export type FormeSocieteAlerte =
  | "SA_AVEC_CONSEIL"
  | "SA_ADMINISTRATEUR_GENERAL"
  | "SARL"
  | "SAS";

export interface StructureHautBilanInput {
  formeJuridique: FormeSocieteAlerte;
  capitalSocialXOF: number;
  primesEmissionXOF: number;
  reservesLegaleEtStatutaireXOF: number;
  autresReservesXOF: number;
  reportANouveauSoldeXOF: number; // Négatif si débiteur (pertes antérieures)
  resultatNetExerciceXOF: number; // Négatif si perte de l'exercice
  provisionsReglementeesXOF: number;
  comptesCourantsAssociesBloquablesXOF: number;
  valeurNetteComptableImmobilisationsXOF: number;
  valeurVenaleEstimeeImmobilisationsXOF: number;
  dateApprobationComptesAGO: string; // Format YYYY-MM-DD
  dateClotureExerciceConstate: string; // Format YYYY-MM-DD
}

export interface DiagnosticAlerteCapitauxPropres {
  capitauxPropresActuelsXOF: number;
  seuilLegalMoitieCapitalXOF: number;
  ratioCapitauxPropresSurCapitalPct: number;
  situationAlerteDeclenchee: boolean;
  estEnCapitauxPropresNegatifs: boolean;
  deficitPourAtteindreMoitieCapitalXOF: number;
  deficitPourReconstituerCapitalTotalXOF: number;
  articleApplicableAUSCGIE: string;
  delaiLimiteConvocationAGE: string;
  delaiLimiteRegularisation2Ans: string;
  statutProcedure: "CONFORME" | "ALERTE_AGE_4_MOIS" | "FORCLUSION_RISQUE_DISSOLUTION";
  sanctionsEtRisquesPenaux: string[];
}

export interface ScenarioRestructurationResultat {
  nomScenario: string;
  description: string;
  nouveauCapitalSocialXOF: number;
  nouveauxCapitauxPropresXOF: number;
  nouveauRatioPct: number;
  estConformeSeuil50Pct: boolean;
  impactsComptablesSYSCOHADA: {
    compte: string;
    libelle: string;
    debitXOF: number;
    creditXOF: number;
  }[];
  etapesJuridiques: string[];
}

export interface BilanCompletReconstitution {
  structureInitiale: StructureHautBilanInput;
  diagnostic: DiagnosticAlerteCapitauxPropres;
  scenarios: {
    augmentationCapitalNumeraire: ScenarioRestructurationResultat;
    coupDaccordeon: ScenarioRestructurationResultat;
    abandonCompteCourantAssocie: ScenarioRestructurationResultat;
    reevaluationLibreImmobilisations: ScenarioRestructurationResultat;
  };
  projetsResolutionsAGE: {
    numero: number;
    titre: string;
    texteResolution: string;
  }[];
  recommandationsCAC: string[];
}

export function calculerCapitauxPropres(s: StructureHautBilanInput): number {
  return (
    s.capitalSocialXOF +
    s.primesEmissionXOF +
    s.reservesLegaleEtStatutaireXOF +
    s.autresReservesXOF +
    s.reportANouveauSoldeXOF +
    s.resultatNetExerciceXOF +
    s.provisionsReglementeesXOF
  );
}

export function diagnostiquerAlerteCapitauxPropres(
  s: StructureHautBilanInput
): DiagnosticAlerteCapitauxPropres {
  const capitauxPropres = calculerCapitauxPropres(s);
  const seuilMoitie = s.capitalSocialXOF / 2;
  const ratio = s.capitalSocialXOF > 0 ? (capitauxPropres / s.capitalSocialXOF) * 100 : 0;
  const alerte = capitauxPropres < seuilMoitie;
  const cpNegatifs = capitauxPropres < 0;

  const deficitMoitie = alerte ? seuilMoitie - capitauxPropres : 0;
  const deficitTotal = s.capitalSocialXOF > capitauxPropres ? s.capitalSocialXOF - capitauxPropres : 0;

  const isSA = s.formeJuridique === "SA_AVEC_CONSEIL" || s.formeJuridique === "SA_ADMINISTRATEUR_GENERAL";
  const article = isSA ? "Article 664 à 668 de l'AUSCGIE" : "Article 371 à 375 de l'AUSCGIE";

  // Calcul des délais
  const dateAGO = new Date(s.dateApprobationComptesAGO);
  const dateLimiteAGE = new Date(dateAGO);
  dateLimiteAGE.setMonth(dateLimiteAGE.getMonth() + 4);

  const dateCloture = new Date(s.dateClotureExerciceConstate);
  const anneeCloture = dateCloture.getFullYear();
  const dateLimite2Ans = new Date(Date.UTC(anneeCloture + 2, 11, 31)); // 31 décembre de N+2

  const sanctions: string[] = [];
  if (alerte) {
    sanctions.push(
      "Délit pénal d'omission de consultation des associés (Art. 890 AUSCGIE) : emprisonnement de 1 à 5 ans et amende contre les dirigeants n'ayant pas convoqué l'AGE dans les 4 mois."
    );
    sanctions.push(
      "Action en dissolution judiciaire (Art. 666 / 373 AUSCGIE) : tout intéressé (créancier, associé minoritaire, etc.) peut demander au tribunal compétent de prononcer la dissolution de la société si la régularisation n'est pas intervenue à la clôture du 2ème exercice."
    );
    sanctions.push(
      "Responsabilité solidaire des dirigeants pour les dettes sociales contractées postérieurement au délai légal d'alerte."
    );
  }

  return {
    capitauxPropresActuelsXOF: capitauxPropres,
    seuilLegalMoitieCapitalXOF: seuilMoitie,
    ratioCapitauxPropresSurCapitalPct: Math.round(ratio * 100) / 100,
    situationAlerteDeclenchee: alerte,
    estEnCapitauxPropresNegatifs: cpNegatifs,
    deficitPourAtteindreMoitieCapitalXOF: deficitMoitie,
    deficitPourReconstituerCapitalTotalXOF: deficitTotal,
    articleApplicableAUSCGIE: article,
    delaiLimiteConvocationAGE: dateLimiteAGE.toISOString().split("T")[0],
    delaiLimiteRegularisation2Ans: dateLimite2Ans.toISOString().split("T")[0],
    statutProcedure: alerte ? "ALERTE_AGE_4_MOIS" : "CONFORME",
    sanctionsEtRisquesPenaux: sanctions,
  };
}

export function simulerScenariosRestructuration(
  s: StructureHautBilanInput,
  diag: DiagnosticAlerteCapitauxPropres
): BilanCompletReconstitution["scenarios"] {
  const montantReconstitutionCible = diag.deficitPourAtteindreMoitieCapitalXOF + 5_000_000; // Marge de sécurité
  const isSA = s.formeJuridique === "SA_AVEC_CONSEIL" || s.formeJuridique === "SA_ADMINISTRATEUR_GENERAL";
  const capitalMinimumLegal = isSA ? 10_000_000 : 1_000_000;

  // 1. Scénario Augmentation de capital en numéraire ou par compensation de CCA
  // Formule mathématique : (CP + X) / (Capital + X) >= 0.5 <=> X >= Capital - 2*CP
  const apportMinimumPour50Pct = Math.max(0, s.capitalSocialXOF - 2 * diag.capitauxPropresActuelsXOF);
  const montantApport = Math.max(apportMinimumPour50Pct + 2_000_000, 10_000_000); // Marge de sécurité
  const nouveauCapitalApport = s.capitalSocialXOF + montantApport;
  const nouveauxCPApport = diag.capitauxPropresActuelsXOF + montantApport;
  const ratioApport = (nouveauxCPApport / nouveauCapitalApport) * 100;

  const scenarioAugmentation: ScenarioRestructurationResultat = {
    nomScenario: "Augmentation de capital en numéraire / compensation de CCA",
    description: "Injection de fonds frais ou incorporation de créances liquides et exigibles d'associés.",
    nouveauCapitalSocialXOF: nouveauCapitalApport,
    nouveauxCapitauxPropresXOF: nouveauxCPApport,
    nouveauRatioPct: Math.round(ratioApport * 100) / 100,
    estConformeSeuil50Pct: ratioApport >= 50,
    impactsComptablesSYSCOHADA: [
      {
        compte: "462 / 521",
        libelle: "Associés, souscription en numéraire ou compensation créances",
        debitXOF: montantApport,
        creditXOF: 0,
      },
      {
        compte: "1013",
        libelle: "Capital social souscrit, appelé, versé",
        debitXOF: 0,
        creditXOF: montantApport,
      },
    ],
    etapesJuridiques: [
      "Arrêté de compte de créance certifié par le Commissaire aux Comptes (si compensation de compte courant).",
      "Rapport du Conseil d'Administration / Gérance à l'Assemblée Générale Extraordinaire.",
      "Délibération de l'AGE constatant la souscription et la libération intégrale.",
      "Dépôt au greffe du RCCM et insertion dans un Journal d'Annonces Légales (JAL).",
    ],
  };

  // 2. Scénario Coup d'accordéon (Réduction à zéro ou apurement des pertes puis augmentation)
  // Perte cumulée à apurer = report à nouveau négatif + perte de l'exercice
  const totalPertesCumulees = Math.abs(
    Math.min(0, s.reportANouveauSoldeXOF) + Math.min(0, s.resultatNetExerciceXOF)
  );
  const reductionCapital = Math.min(s.capitalSocialXOF - capitalMinimumLegal, totalPertesCumulees);
  const reaugmentationNecessaire = Math.max(capitalMinimumLegal, montantReconstitutionCible);
  const capitalApresAccordeon = Math.max(capitalMinimumLegal, s.capitalSocialXOF - reductionCapital + reaugmentationNecessaire);
  const cpApresAccordeon = diag.capitauxPropresActuelsXOF + reaugmentationNecessaire;
  const ratioAccordeon = (cpApresAccordeon / capitalApresAccordeon) * 100;

  const scenarioCoupDaccordeon: ScenarioRestructurationResultat = {
    nomScenario: "Coup d'accordéon (Réduction motivée par les pertes + Augmentation)",
    description: "Épuration définitive des reports à nouveau débiteurs par réduction de capital, suivie d'une recapitalisation immédiate.",
    nouveauCapitalSocialXOF: capitalApresAccordeon,
    nouveauxCapitauxPropresXOF: cpApresAccordeon,
    nouveauRatioPct: Math.round(ratioAccordeon * 100) / 100,
    estConformeSeuil50Pct: ratioAccordeon >= 50,
    impactsComptablesSYSCOHADA: [
      {
        compte: "1013",
        libelle: "Réduction de capital social pour absorption des pertes",
        debitXOF: reductionCapital,
        creditXOF: 0,
      },
      {
        compte: "139",
        libelle: "Apurement du report à nouveau débiteur (pertes antérieures)",
        debitXOF: 0,
        creditXOF: reductionCapital,
      },
      {
        compte: "521",
        libelle: "Apport de numéraire - Augmentation de capital simultanée",
        debitXOF: reaugmentationNecessaire,
        creditXOF: 0,
      },
      {
        compte: "1013",
        libelle: "Reconstitution du capital social émis",
        debitXOF: 0,
        creditXOF: reaugmentationNecessaire,
      },
    ],
    etapesJuridiques: [
      "Vérification de non-opposition des créanciers (délai de 30 jours sauf si réduction non motivée par les pertes).",
      "Émission du rapport spécial du Commissaire aux Comptes sur le coup d'accordéon.",
      "Adoption sous condition suspensive de la réalisation de l'augmentation de capital.",
    ],
  };

  // 3. Scénario Abandon de compte courant d'associé avec clause de retour à meilleure fortune
  const montantAbandon = Math.min(
    s.comptesCourantsAssociesBloquablesXOF,
    Math.max(diag.deficitPourAtteindreMoitieCapitalXOF + 2_000_000, 10_000_000)
  );
  const cpApresAbandon = diag.capitauxPropresActuelsXOF + montantAbandon;
  const ratioAbandon = s.capitalSocialXOF > 0 ? (cpApresAbandon / s.capitalSocialXOF) * 100 : 0;

  const scenarioAbandon: ScenarioRestructurationResultat = {
    nomScenario: "Abandon de créances en compte courant d'associé avec retour à meilleure fortune",
    description: "Génération immédiate d'un produit exceptionnel améliorant le résultat et les capitaux propres sans modifier le capital.",
    nouveauCapitalSocialXOF: s.capitalSocialXOF,
    nouveauxCapitauxPropresXOF: cpApresAbandon,
    nouveauRatioPct: Math.round(ratioAbandon * 100) / 100,
    estConformeSeuil50Pct: ratioAbandon >= 50,
    impactsComptablesSYSCOHADA: [
      {
        compte: "462",
        libelle: "Débit du compte courant de l'associé abandonneur",
        debitXOF: montantAbandon,
        creditXOF: 0,
      },
      {
        compte: "841",
        libelle: "Produits exceptionnels sur opérations de gestion (Abandon de créance)",
        debitXOF: 0,
        creditXOF: montantAbandon,
      },
    ],
    etapesJuridiques: [
      "Convention d'abandon de créance avec clause expresse de retour à meilleure fortune.",
      "Notification au Commissaire aux Comptes (convention réglementée Art. 438 AUSCGIE).",
      "Rétablissement automatique du passif lorsque la société dégagera un résultat net bénéficiaire suffisant.",
    ],
  };

  // 4. Scénario Réévaluation libre des immobilisations (AUDCIF Art. 62-65)
  const plusValueLatente = Math.max(
    0,
    s.valeurVenaleEstimeeImmobilisationsXOF - s.valeurNetteComptableImmobilisationsXOF
  );
  const cpApresReeval = diag.capitauxPropresActuelsXOF + plusValueLatente;
  const ratioReeval = s.capitalSocialXOF > 0 ? (cpApresReeval / s.capitalSocialXOF) * 100 : 0;

  const scenarioReevaluation: ScenarioRestructurationResultat = {
    nomScenario: "Réévaluation libre des immobilisations corporelles et financières (AUDCIF)",
    description: "Inscription au bilan de la plus-value latente sur les actifs réévalués en contrepartie d'un écart de réévaluation (106).",
    nouveauCapitalSocialXOF: s.capitalSocialXOF,
    nouveauxCapitauxPropresXOF: cpApresReeval,
    nouveauRatioPct: Math.round(ratioReeval * 100) / 100,
    estConformeSeuil50Pct: ratioReeval >= 50,
    impactsComptablesSYSCOHADA: [
      {
        compte: "241 / 231",
        libelle: "Réévaluation de la valeur brute des immobilisations",
        debitXOF: plusValueLatente,
        creditXOF: 0,
      },
      {
        compte: "1061",
        libelle: "Écart de réévaluation libre (Capitaux propres)",
        debitXOF: 0,
        creditXOF: plusValueLatente,
      },
    ],
    etapesJuridiques: [
      "Rapport d'expertise indépendante sur la valeur vénale des immobilisations.",
      "Validation de l'écart par le Commissaire aux Comptes.",
      "Non-distribuabilité de l'écart de réévaluation (incorporable uniquement au capital).",
    ],
  };

  return {
    augmentationCapitalNumeraire: scenarioAugmentation,
    coupDaccordeon: scenarioCoupDaccordeon,
    abandonCompteCourantAssocie: scenarioAbandon,
    reevaluationLibreImmobilisations: scenarioReevaluation,
  };
}

export function genererProjetsResolutionsAGE(
  s: StructureHautBilanInput,
  diag: DiagnosticAlerteCapitauxPropres
): BilanCompletReconstitution["projetsResolutionsAGE"] {
  const isSA = s.formeJuridique === "SA_AVEC_CONSEIL" || s.formeJuridique === "SA_ADMINISTRATEUR_GENERAL";
  const article = isSA ? "664 de l'Acte Uniforme OHADA" : "371 de l'Acte Uniforme OHADA";

  return [
    {
      numero: 1,
      titre: "Constatation de la situation des capitaux propres et refus de dissolution anticipée",
      texteResolution: `L'Assemblée Générale Extraordinaire, après avoir pris connaissance du rapport des dirigeants et du rapport du Commissaire aux Comptes, constate que les capitaux propres de la société, ressortant à ${diag.capitauxPropresActuelsXOF.toLocaleString(
        "fr-FR"
      )} XOF, sont devenus inférieurs à la moitié du capital social (${diag.seuilLegalMoitieCapitalXOF.toLocaleString(
        "fr-FR"
      )} XOF) du fait des pertes constatées au cours de l'exercice clos le ${
        s.dateClotureExerciceConstate
      }. En application de l'article ${article}, l'Assemblée Générale décide de ne pas prononcer la dissolution anticipée de la société et de poursuivre ses activités.`,
    },
    {
      numero: 2,
      titre: "Engagement de régularisation des capitaux propres dans le délai légal de deux ans",
      texteResolution: `L'Assemblée Générale Extraordinaire prend acte de l'obligation légale incombant à la société de régulariser sa situation au plus tard à la clôture du deuxième exercice suivant (soit le ${
        diag.delaiLimiteRegularisation2Ans
      }), par voie de reconstitution des capitaux propres à concurrence d'une valeur au moins égale à la moitié du capital social ou par voie de réduction de capital à concurrence des pertes non apurées.`,
    },
    {
      numero: 3,
      titre: "Pouvoirs pour l'accomplissement des formalités de dépôt et de publicité légale",
      texteResolution:
        "L'Assemblée Générale Extraordinaire confère tous pouvoirs au porteur d'un original, d'un extrait ou d'une copie du présent procès-verbal pour effectuer les formalités de dépôt auprès du Greffe du Tribunal chargé du Registre du Commerce et du Crédit Mobilier (RCCM) et les publications prescrites par la loi.",
    },
  ];
}

export function auditerEtReconstituerCapitauxPropres(
  input: StructureHautBilanInput
): BilanCompletReconstitution {
  const diagnostic = diagnostiquerAlerteCapitauxPropres(input);
  const scenarios = simulerScenariosRestructuration(input, diagnostic);
  const projetsResolutionsAGE = genererProjetsResolutionsAGE(input, diagnostic);

  const recommandationsCAC: string[] = [
    "Vérifier le strict respect du délai de 4 mois pour la tenue de l'AGE à compter de l'AGO ayant approuvé les comptes déficitaires.",
    "Déclencher immédiatement la procédure d'alerte du Commissaire aux Comptes (Art. 153 AUSCGIE) si aucune convocation d'AGE n'est intervenue à l'expiration du 3ème mois.",
    "Si l'AGE n'a pas été convoquée par les dirigeants dans le délai légal de 4 mois, procéder à la convocation directe de l'Assemblée par le Commissaire aux Comptes.",
    "Déposer obligatoirement la décision de non-dissolution au Greffe du RCCM et procéder à l'insertion dans un Journal d'Annonces Légales (JAL).",
    "Assurer un suivi trimestriel de la trajectoire de redressement pour éviter la forclusion au terme du délai de 2 exercices qui ouvrirait l'action en dissolution judiciaire à tout créancier.",
  ];

  return {
    structureInitiale: input,
    diagnostic,
    scenarios,
    projetsResolutionsAGE,
    recommandationsCAC,
  };
}
