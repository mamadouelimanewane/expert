/**
 * Moteur d'Optimisation du Prorata de TVA & Prévention des Rejets de Déduction — OHADA / UEMOA / CEMAC
 * Gestion du prorata général de déduction, affectation directe (règle de l'affectation),
 * régularisations annuelles et détection des exclusions légales (véhicules tourisme, réceptions, carburants).
 * Moteur TypeScript pur, 0 dépendances externes.
 */

export interface DepenseTVAInput {
  id: string;
  designation: string;
  categorie:
    | "MARCHANDISES_MATIERES"
    | "SERVICES_EXPLOITATION"
    | "IMMOBILISATION_PRODUCTIVE"
    | "VEHICULE_TOURISME"
    | "FRAIS_RECEPTION_RESTAURATION"
    | "CARBURANT_VEHICULE_TOURISME"
    | "LOYER_LOCAUX_COMMERCIAUX";
  montantHTXOF: number;
  tauxTVAPourcent: number; // ex. 18%
  tvaFactureeXOF: number;
  secteurUtilisation: "ACTIVITE_TAXABLE" | "ACTIVITE_EXONEREE" | "USAGE_MIXTE";
  justificatifConforme: boolean; // Facture normalisée avec NIF, TVA apparente
}

export interface ChiffreAffairesProrataInput {
  caTaxableLocalXOF: number;
  caExportationsTaxablesXOF: number; // Exonérées avec droit à déduction
  caActivitesExonereesSansDroitXOF: number; // Opérations exonérées hors champ (santé, enseignement, etc.)
  autresProduitsHorsChampXOF: number;
}

export interface ContexteTVAEntreprise {
  pays: string;
  anneeFiscale: number;
  chiffreAffairesProrata: ChiffreAffairesProrataInput;
  depenses: DepenseTVAInput[];
}

export interface ResultatLigneDepenseTVA {
  depense: DepenseTVAInput;
  tvaEligibleTheoriqueXOF: number;
  coefAssujettissement: number; // 0 ou 1
  coefTaxation: number; // 0 (exonéré), 1 (taxable), ou prorata (mixte)
  coefAdmission: number; // 0 (exclu légalement) ou 1
  tvaDeductibleRetenueXOF: number;
  tvaRejeteeXOF: number;
  motifRejetOuExclusion?: string;
}

export interface BilanOptimisationTVA {
  tauxProrataDeductionCalcule_pct: number;
  totalTVAFactureeAchatsXOF: number;
  totalTVADeductibleXOF: number;
  totalTVARejeteeXOF: number;
  tvaRecuperableSupplementairePotentielleXOF: number; // Régularisations ou factures à régulariser
  lignes: ResultatLigneDepenseTVA[];
  alertesControleFiscal: string[];
  recommandationsOptimisation: string[];
  odRegularisationSYSCOHADA: {
    compte: string;
    libelle: string;
    debitXOF: number;
    creditXOF: number;
  }[];
}

export function calculerProrataTVA(ca: ChiffreAffairesProrataInput): number {
  const numerateur = ca.caTaxableLocalXOF + ca.caExportationsTaxablesXOF;
  const denominateur =
    numerateur + ca.caActivitesExonereesSansDroitXOF + ca.autresProduitsHorsChampXOF;

  if (denominateur <= 0) return 100;
  const ratio = (numerateur / denominateur) * 100;
  // Arrondi supérieur à l'unité en droit fiscal UEMOA (ex: 84.1% -> 85%)
  return Math.min(100, Math.ceil(ratio));
}

export function optimiserDeductionsTVA(
  contexte: ContexteTVAEntreprise
): BilanOptimisationTVA {
  const prorataPct = calculerProrataTVA(contexte.chiffreAffairesProrata);
  const prorataDecimal = prorataPct / 100;

  const lignes: ResultatLigneDepenseTVA[] = [];
  let totalFacturee = 0;
  let totalDeductible = 0;
  let totalRejetee = 0;
  let potentielRecuperable = 0;

  const alertes: string[] = [];
  const recommandations: string[] = [];

  for (const dep of contexte.depenses) {
    totalFacturee += dep.tvaFactureeXOF;

    let coefAdmission = 1;
    let motif = "";

    // 1. Exclusions légales de plein droit (Directive UEMOA / CGI)
    if (
      dep.categorie === "VEHICULE_TOURISME" ||
      dep.categorie === "CARBURANT_VEHICULE_TOURISME"
    ) {
      coefAdmission = 0;
      motif = "Exclusion légale : véhicules de tourisme et carburants associés non admis à déduction.";
    } else if (dep.categorie === "FRAIS_RECEPTION_RESTAURATION") {
      coefAdmission = 0;
      motif = "Exclusion légale : frais de réception, hébergement et spectacles expressément exclus du droit à déduction.";
    } else if (!dep.justificatifConforme) {
      coefAdmission = 0;
      motif = "Pièce non probante : absence de facture normalisée mentionnant le NIF/TVA apparente.";
      potentielRecuperable += dep.tvaFactureeXOF;
    }

    // 2. Règle de l'affectation directe & coefficient de taxation
    let coefTaxation = 1;
    if (dep.secteurUtilisation === "ACTIVITE_EXONEREE") {
      coefTaxation = 0;
      if (coefAdmission === 1) {
        motif = "Affectation directe exclusive à une activité exonérée sans droit à déduction.";
      }
    } else if (dep.secteurUtilisation === "USAGE_MIXTE") {
      coefTaxation = prorataDecimal;
    }

    const coefDeduction = coefAdmission * coefTaxation;
    const tvaDeductible = Math.round(dep.tvaFactureeXOF * coefDeduction);
    const tvaRejetee = Math.round(dep.tvaFactureeXOF - tvaDeductible);

    totalDeductible += tvaDeductible;
    totalRejetee += tvaRejetee;

    lignes.push({
      depense: dep,
      tvaEligibleTheoriqueXOF: dep.tvaFactureeXOF,
      coefAssujettissement: 1,
      coefTaxation,
      coefAdmission,
      tvaDeductibleRetenueXOF: tvaDeductible,
      tvaRejeteeXOF: tvaRejetee,
      motifRejetOuExclusion: motif || undefined,
    });
  }

  // Alertes de contrôle fiscal
  if (prorataPct < 70 && contexte.chiffreAffairesProrata.caActivitesExonereesSansDroitXOF > 0) {
    alertes.push(
      `Prorata général faible (${prorataPct}%) : risque élevé de redressement en cas de déduction intégrale des charges de siège et frais généraux mixtes.`
    );
  }
  const nbFacturesNonConformes = contexte.depenses.filter((d) => !d.justificatifConforme).length;
  if (nbFacturesNonConformes > 0) {
    alertes.push(
      `${nbFacturesNonConformes} dépense(s) comportent une TVA facturée sans facture normalisée conforme. Risque de rejet systématique en contrôle fiscal sur pièces.`
    );
  }

  // Recommandations
  recommandations.push(
    "Isoler strictement en comptabilité auxiliaire les achats affectés aux lignes de produits exonérées pour éviter la contamination du droit à déduction général."
  );
  if (potentielRecuperable > 0) {
    recommandations.push(
      `Réclamer des factures d'avoirs ou duplicatas normalisés auprès des fournisseurs pour récupérer jusqu'à ${potentielRecuperable.toLocaleString("fr-FR")} XOF de TVA actuellement non déductible.`
    );
  }

  // Écritures de régularisation SYSCOHADA (TVA déductible vs TVA non récupérable passée en charge)
  const odRegularisationSYSCOHADA = [
    {
      compte: "4452",
      libelle: "État, TVA récupérable sur achats & services",
      debitXOF: totalDeductible,
      creditXOF: 0,
    },
    {
      compte: "6415",
      libelle: "TVA non récupérable incorporée aux charges",
      debitXOF: totalRejetee,
      creditXOF: 0,
    },
    {
      compte: "4454",
      libelle: "TVA facturée en attente de régularisation",
      debitXOF: 0,
      creditXOF: totalFacturee,
    },
  ];

  return {
    tauxProrataDeductionCalcule_pct: prorataPct,
    totalTVAFactureeAchatsXOF: totalFacturee,
    totalTVADeductibleXOF: totalDeductible,
    totalTVARejeteeXOF: totalRejetee,
    tvaRecuperableSupplementairePotentielleXOF: potentielRecuperable,
    lignes,
    alertesControleFiscal: alertes,
    recommandationsOptimisation: recommandations,
    odRegularisationSYSCOHADA,
  };
}
