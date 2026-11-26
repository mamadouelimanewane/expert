export type TypeMarche =
  | "FOURNITURES"
  | "TRAVAUX"
  | "SERVICES"
  | "PRESTATIONS_INTELLECTUELLES";

export type RegimeMarchePublic =
  | "ARCOP_BURKINA"
  | "DGMP_COTE_IVOIRE"
  | "ARMP_SENEGAL"
  | "PASSATION_CAMEROUN"
  | "ARMP_MALI"
  | "ANRMP_TOGO";

export type TypeProcedureMarche =
  | "CONSULTATION"
  | "AOO"
  | "AOI"
  | "GRE_A_GRE";

export interface PieceAdministrative {
  code: string;
  libelle: string;
  obligatoire: boolean;
  validiteMois?: number;
  note?: string;
}

export interface DossierMarchePublic {
  intitule: string;
  typeMarche: TypeMarche;
  regime: RegimeMarchePublic;
  montantEstimatifXOF: number;
  delaiExecutionJours: number;
  cautionnementProvisoire: number;
  cautionnementDefinitif: number;
  criteresSelection: string[];
  soumisSeuil: TypeProcedureMarche;
}

export interface ChecklistItem {
  categorie: "Pièces administratives" | "Offre technique" | "Offre financière";
  item: string;
  statut: "OK" | "A_VERIFIER" | "MANQUANT";
  details?: string;
}

export interface ResultatConformite {
  dossier: DossierMarchePublic;
  piecesRequises: PieceAdministrative[];
  checklistConformite: ChecklistItem[];
  scoreConformite: number;
  alertes: string[];
  recommandations: string[];
  delaiDepotMinJours: number;
  montantCautionnementXOF: number;
  typeProcedure: TypeProcedureMarche;
  referencesReglementaires: string[];
}

const REFERENCES_REGLEMENTAIRES: Record<RegimeMarchePublic, string[]> = {
  ARCOP_BURKINA: [
    "Loi n°039-2016/AN portant réglementation générale de la commande publique (Burkina Faso)",
    "Décret n°2017-0049/PRES/PM/MINEFID portant procédures de passation et d'exécution des marchés publics",
    "Directive UEMOA n°04/2005/CM/UEMOA relative aux procédures de passation des marchés publics",
  ],
  DGMP_COTE_IVOIRE: [
    "Ordonnance n°2019-679 du 24 juillet 2019 portant Code des marchés publics (Côte d'Ivoire)",
    "Décret n°2021-909 fixant les seuils de passation et d'approbation (DGMP / ANRMP-CI)",
    "Directive UEMOA n°05/2005/CM/UEMOA sur le contrôle et la régulation des marchés publics",
  ],
  ARMP_SENEGAL: [
    "Décret n°2022-2295 du 28 décembre 2022 portant Code des marchés publics du Sénégal (ARCOP)",
    "Arrêté ministériel fixant les seuils de passation et les pièces justificatives fiscales et sociales",
    "Directive UEMOA n°04/2005/CM/UEMOA portant procédures de passation des marchés publics",
  ],
  PASSATION_CAMEROUN: [
    "Décret n°2018/366 du 20 juin 2018 portant Code des Marchés Publics (Cameroun / ARMP)",
    "Circulaire MINMAP relative à la constitution des dossiers de soumission et cautionnements",
  ],
  ARMP_MALI: [
    "Décret n°2015-0604/P-RM du 25 septembre 2015 portant Code des marchés publics et des délégations de service public (Mali)",
    "Directive UEMOA n°04/2005/CM/UEMOA relative aux marchés publics",
  ],
  ANRMP_TOGO: [
    "Loi n°2021-033 du 31 décembre 2021 relative aux marchés publics (Togo / ARC-MP)",
    "Décret n°2022-080/PR portant Code des marchés publics",
    "Directive UEMOA n°04/2005/CM/UEMOA relative aux procédures de passation",
  ],
};

export function determinerSeuils(
  montant: number,
  _regime: RegimeMarchePublic
): TypeProcedureMarche {
  void _regime;
  if (montant < 5_000_000) return "GRE_A_GRE";
  if (montant < 50_000_000) return "CONSULTATION";
  if (montant < 500_000_000) return "AOO";
  return "AOI";
}

export function genererPiecesAdministratives(
  typeMarche: TypeMarche,
  regime: RegimeMarchePublic
): PieceAdministrative[] {
  const caisseSociale =
    regime === "DGMP_COTE_IVOIRE" || regime === "PASSATION_CAMEROUN"
      ? "CNPS"
      : regime === "ARMP_SENEGAL"
        ? "CSS / IPRES"
        : "CNSS";

  const pieces: PieceAdministrative[] = [
    {
      code: "DC1",
      libelle: "Lettre de candidature et engagement de soumissionnaire",
      obligatoire: true,
      validiteMois: 6,
      note: "À signer par le représentant légal dûment habilité avec cachet de l'entreprise.",
    },
    {
      code: "DC2",
      libelle: "Déclaration du candidat (capacités juridiques, techniques et financières)",
      obligatoire: true,
      validiteMois: 6,
      note: "Inclure le chiffre d'affaires des 3 derniers exercices certifié.",
    },
    {
      code: "ATT_FISC",
      libelle: "Attestation de régularité fiscale (quittance / quitus fiscal)",
      obligatoire: true,
      validiteMois: 3,
      note: "Délivrée par la Direction Générale des Impôts, en cours de validité à la date d'ouverture des plis.",
    },
    {
      code: "ATT_SOC",
      libelle: `Attestation de régularité sociale (${caisseSociale})`,
      obligatoire: true,
      validiteMois: 3,
      note: "Justificatif à jour des cotisations sociales.",
    },
    {
      code: "NON_FAILLITE",
      libelle: "Attestation de non-faillite, non-liquidation et non-règlement préventif",
      obligatoire: true,
      validiteMois: 3,
      note: "Délivrée par le Greffe du Tribunal de Commerce (AUPCAP OHADA).",
    },
    {
      code: "RCCM",
      libelle: "Extrait du Registre du Commerce et du Crédit Mobilier (RCCM)",
      obligatoire: true,
      validiteMois: 12,
      note: "Copie certifiée conforme ou extrait récent.",
    },
    {
      code: "STATUTS",
      libelle: "Statuts mis à jour et pouvoirs du signataire",
      obligatoire: true,
      note: "Joindre la délégation de pouvoir si le signataire n'est pas le gérant/DG statutaire.",
    },
    {
      code: "CAUTION_PROV",
      libelle: "Cautionnement provisoire (garantie de soumission bancaire)",
      obligatoire: true,
      validiteMois: 0,
      note: "Émise par une banque agréée BCEAO/BEAC ou compagnie d'assurance habilitée.",
    },
  ];

  if (typeMarche === "TRAVAUX") {
    pieces.push(
      {
        code: "PLAN_TRESO",
        libelle: "Plan de trésorerie prévisionnelle et ligne de crédit bancaire",
        obligatoire: true,
        validiteMois: 3,
        note: "Indispensable pour couvrir le préfinancement des travaux avant décomptes.",
      },
      {
        code: "AGREMENT_BTP",
        libelle: "Agrément technique BTP / classification sectorielle",
        obligatoire: true,
        validiteMois: 12,
        note: "Vérifier la catégorie requise par le DAO.",
      }
    );
  }

  if (typeMarche === "PRESTATIONS_INTELLECTUELLES" || typeMarche === "SERVICES") {
    pieces.push({
      code: "REF_SIMILAIRES",
      libelle: "Attestations de bonne exécution et références de marchés similaires",
      obligatoire: true,
      note: "Minimum 2 à 3 PV de réception ou attestations de service fait sur les 5 dernières années.",
    });
  }

  if (typeMarche === "FOURNITURES") {
    pieces.push({
      code: "AUT_FABRICANT",
      libelle: "Autorisation du fabricant / certificat d'origine des équipements",
      obligatoire: false,
      note: "Exigée si mentionnée dans les Données Particulières de l'Appel d'Offres (DPAO).",
    });
  }

  return pieces;
}

export function genererChecklistConformite(dossier: DossierMarchePublic): ChecklistItem[] {
  const items: ChecklistItem[] = [
    {
      categorie: "Pièces administratives",
      item: "Validité des attestations fiscales, sociales et non-faillite (< 3 mois)",
      statut: "A_VERIFIER",
      details: "Contrôler la date d'expiration par rapport à la date limite de dépôt des offres.",
    },
    {
      categorie: "Pièces administratives",
      item: "Signatures, paraphes et cachets sur DC1, DC2 et acte d'engagement",
      statut: "A_VERIFIER",
      details: "Toute rature non paraphée ou absence de signature entraîne le rejet.",
    },
    {
      categorie: "Pièces administratives",
      item: "Authenticité et durée de validité de la caution provisoire",
      statut: "A_VERIFIER",
      details: "La caution doit dépasser d'au moins 30 jours la durée de validité des offres.",
    },
    {
      categorie: "Pièces administratives",
      item: "Séparation stricte des enveloppes (Administrative / Technique / Financière)",
      statut: "A_VERIFIER",
      details: "Respecter le format Original + Copies exigé par le DAO.",
    },
    {
      categorie: "Offre technique",
      item: "Note méthodologique adaptée aux termes de référence (TDR / CCTP)",
      statut: "A_VERIFIER",
      details: "Aligner chaque chapitre sur les critères de notation technique du DAO.",
    },
    {
      categorie: "Offre technique",
      item: "CV signés et diplômes légalisés de l'équipe clé proposée",
      statut: "A_VERIFIER",
      details: "Joindre les attestations de disponibilité signées par chaque expert.",
    },
    {
      categorie: "Offre technique",
      item: "Planning d'exécution détaillé (diagramme de Gantt) cohérent avec le délai",
      statut: "A_VERIFIER",
      details: `Délai cible : ${dossier.delaiExecutionJours} jours calendaires.`,
    },
    {
      categorie: "Offre technique",
      item: "PV de réception et attestations de bonne exécution des références",
      statut: "A_VERIFIER",
      details: "Sans attestation signée du maître d'ouvrage, la référence n'est pas comptabilisée.",
    },
    {
      categorie: "Offre financière",
      item: "Bordereau des Prix Unitaires (BPU) et DQE complets sans ligne omise",
      statut: "A_VERIFIER",
      details: "Vérifier la concordance entre prix en chiffres et prix en lettres.",
    },
    {
      categorie: "Offre financière",
      item: "Sous-détail des prix unitaires et cohérence arithmétique",
      statut: "A_VERIFIER",
      details: "Recalculer tous les totaux HT, TVA et TTC.",
    },
    {
      categorie: "Offre financière",
      item: "Récapitulatif général financier daté, signé et cacheté",
      statut: "A_VERIFIER",
      details: "Mentionner explicitement le régime fiscal applicable (HT/HD ou TTC).",
    },
  ];

  if (dossier.montantEstimatifXOF > 50_000_000) {
    items.push({
      categorie: "Pièces administratives",
      item: "Attestation de capacité financière / ligne de crédit bancaire",
      statut: "A_VERIFIER",
      details: "Exigée au-delà de 50 M XOF pour justifier la liquidité d'exécution.",
    });
  }

  return items;
}

export function evaluerConformiteOffre(dossier: DossierMarchePublic): ResultatConformite {
  const typeProcedure = determinerSeuils(dossier.montantEstimatifXOF, dossier.regime);
  const piecesRequises = genererPiecesAdministratives(dossier.typeMarche, dossier.regime);

  if (dossier.montantEstimatifXOF > 50_000_000) {
    piecesRequises.push({
      code: "NANTISSEMENT",
      libelle: "Engagement de nantissement ou attestation de ligne de crédit bancaire",
      obligatoire: false,
      note: "Recommandé pour les marchés supérieurs à 50 M XOF afin de sécuriser le préfinancement.",
    });
  }

  const checklistConformite = genererChecklistConformite(dossier);
  const montantCautionnementXOF = Math.round(
    (dossier.montantEstimatifXOF * dossier.cautionnementProvisoire) / 100
  );

  const okCount = checklistConformite.filter((c) => c.statut === "OK").length;
  const scoreConformite =
    checklistConformite.length > 0
      ? Math.round((okCount / checklistConformite.length) * 100)
      : 0;

  const alertes: string[] = [];
  if (dossier.cautionnementProvisoire < 1) {
    alertes.push(
      `Cautionnement provisoire inférieur à 1% (${dossier.cautionnementProvisoire}%) : risque de rejet pour garantie insuffisante selon les standards UEMOA (généralement 1% à 3%).`
    );
  }
  if (dossier.delaiExecutionJours < 30 && dossier.typeMarche === "TRAVAUX") {
    alertes.push(
      `Délai d'exécution très court (${dossier.delaiExecutionJours} jours) pour un marché de TRAVAUX : risque de pénalités de retard.`
    );
  }
  if (dossier.montantEstimatifXOF >= 500_000_000 && dossier.soumisSeuil !== "AOI") {
    alertes.push(
      `Montant ≥ 500 000 000 XOF mais procédure déclarée « ${dossier.soumisSeuil} » : le seuil communautaire impose un Appel d'Offres International (AOI).`
    );
  }
  if (dossier.cautionnementDefinitif > 5) {
    alertes.push(
      `Cautionnement définitif fixé à ${dossier.cautionnementDefinitif}% : le plafond usuel UEMOA est de 5% du montant du marché.`
    );
  }

  const recommandations: string[] = [
    "Constituer un dossier administratif maître actualisé chaque trimestre (quitus fiscal, social, non-faillite) pour répondre rapidement aux consultations.",
    "Faire viser le BPU/DQE et le récapitulatif financier par deux contrôleurs indépendants pour éliminer toute erreur arithmétique éliminatoire.",
  ];

  if (dossier.typeMarche === "TRAVAUX") {
    recommandations.push(
      "Joindre une attestation de visite de site signée et un calendrier de mobilisation du matériel clé (engins, chef de chantier)."
    );
  } else if (dossier.typeMarche === "PRESTATIONS_INTELLECTUELLES") {
    recommandations.push(
      "Mettre en avant la qualification des experts clés (≥ 70% de la note technique) et fournir des CV formatés selon le modèle type du bailleur/ARCOP."
    );
  } else if (dossier.typeMarche === "FOURNITURES") {
    recommandations.push(
      "Sécuriser les fiches techniques constructeur, délais de livraison CAF/DDP et clauses de garantie SAV sur 12 à 24 mois."
    );
  } else {
    recommandations.push(
      "Détailler les SLA (niveaux de service), le plan de continuité et les moyens humains dédiés à l'exécution."
    );
  }

  const delaisParProcedure: Record<TypeProcedureMarche, number> = {
    GRE_A_GRE: 10,
    CONSULTATION: 15,
    AOO: 30,
    AOI: 45,
  };

  return {
    dossier,
    piecesRequises,
    checklistConformite,
    scoreConformite,
    alertes,
    recommandations,
    delaiDepotMinJours: delaisParProcedure[typeProcedure],
    montantCautionnementXOF,
    typeProcedure,
    referencesReglementaires: REFERENCES_REGLEMENTAIRES[dossier.regime],
  };
}
