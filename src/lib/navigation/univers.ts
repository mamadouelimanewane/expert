// ─────────────────────────────────────────────────────────────────────────────
import { ECRANS_REMPLACES } from "@/lib/navigation/ecrans-remplaces";
// Univers métier de Cabinet 360 : la source unique de l'organisation des écrans.
//
// L'application exposait jusqu'ici plusieurs classements concurrents (barre
// latérale en 12 sections, hub de 42 modules en 10 familles, plan des écrans
// rangé par dossier technique, catalogue public). Chaque écran avait donc
// plusieurs « adresses mentales ». Ce fichier range TOUS les écrans utiles dans
// un seul classement, pensé à partir du métier de l'expert-comptable :
//
//   1. le cœur de métier (tenue, clôture, fiscalité, paie, audit) ;
//   2. le cabinet et ses clients (relation, missions, pilotage) ;
//   3. aller plus loin (conseil, groupes et juridique, TPE, IA) ;
//   4. paramètres et aide.
//
// Chaque univers a ses écrans « essentiels » (ce qu'on ouvre tous les jours),
// ses parcours guidés (« Je veux… ») et la liste complète de ses modules.
// tests/univers.test.ts vérifie que chaque écran de l'application est rangé
// exactement une fois (ou volontairement exclu : alias, impression, pages
// publiques) et que chaque lien pointe vers un écran qui existe.
// ─────────────────────────────────────────────────────────────────────────────

export type Famille = "coeur" | "cabinet" | "plus" | "plateforme";

export type EcranUnivers = { href: string; label: string; desc?: string };

export type GroupeUnivers = { titre: string; ecrans: EcranUnivers[] };

export type Univers = {
  id: string;
  titre: string;
  accroche: string;
  famille: Famille;
  icone: string;
  couleur: string;
  /** Les 3 à 5 écrans les plus utiles, présentés en premier. */
  essentiels: string[];
  groupes: GroupeUnivers[];
};

export type EtapeParcours = { titre: string; href: string; aide: string };

export type Parcours = {
  id: string;
  titre: string;
  pour: string;
  univers: string;
  duree: string;
  etapes: EtapeParcours[];
};

export const FAMILLES: { id: Famille; titre: string; sousTitre: string }[] = [
  { id: "coeur", titre: "Le cœur du métier", sousTitre: "Tenue, clôture, fiscalité, paie et audit : le quotidien de l'expert-comptable." },
  { id: "cabinet", titre: "Le cabinet et ses clients", sousTitre: "Relation client, missions, honoraires et pilotage de l'activité." },
  { id: "plus", titre: "Aller plus loin", sousTitre: "Conseil, groupes et juridique, TPE et mobile money, assistants IA." },
  { id: "plateforme", titre: "Paramètres et aide", sousTitre: "Réglages du cabinet, sécurité, formation et documentation." },
];

const e = (href: string, label: string, desc?: string): EcranUnivers => (desc ? { href, label, desc } : { href, label });

export const UNIVERS: Univers[] = [
  // ───────────────────────────── Cœur du métier ─────────────────────────────
  {
    id: "tenue",
    titre: "Tenue comptable",
    accroche: "Collecter les pièces, saisir, rapprocher la banque et réviser les dossiers.",
    famille: "coeur",
    icone: "Calculator",
    couleur: "#006b42",
    essentiels: ["/comptabilite/journal", "/comptabilite/production", "/comptabilite/releves-bancaires", "/comptabilite/rapprochement-bancaire", "/pieces/smart-ingestion"],
    groupes: [
      {
        titre: "Saisie et journal",
        ecrans: [
          e("/comptabilite/journal", "Journal comptable", "Saisie en partie double, validation, lettrage, balance et clôture."),
          e("/comptabilite/production", "Production et révision", "Les écritures au journal de tous les dossiers, à réviser."),
          e("/comptabilite/journal/dossiers", "Avancement des dossiers", "Où en est la tenue de chaque dossier."),
          e("/comptabilite/journal/editions", "Éditions légales", "Journaux, grand livre, balance, à imprimer."),
          e("/comptabilite/auto-imputation", "Imputation automatique", "Propositions de comptes et lettrage assistés."),
          e("/comptabilite/auxiliaire", "Comptabilité auxiliaire", "Comptes clients et fournisseurs."),
          e("/comptabilite/ecritures-recurrentes", "Écritures récurrentes", "Loyers, abonnements, échéances : un modèle généré en brouillon chaque mois."),
          e("/comptabilite/lettrage", "Lettrage", "Grand livre et rapprochement des factures et des règlements."),
          e("/comptabilite/balance", "Balance", "Balance générale et auxiliaire du dossier."),
          e("/comptabilite/caisse", "Caisse", "Brouillard et contrôle de caisse."),
          e("/comptabilite/copilote-vocal", "Saisie vocale", "Dicter des opérations, y compris par message vocal."),
          e("/fec-export", "Export du fichier des écritures", "Fichier normé des écritures comptables."),
        ],
      },
      {
        titre: "Pièces et documents",
        ecrans: [
          e("/pieces/smart-ingestion", "Collecte des pièces", "Pièces reçues par e-mail, WhatsApp ou dépôt, lues automatiquement."),
          e("/scan", "Numérisation", "Scanner une pièce avec reconnaissance de texte."),
          e("/ingest", "File de collecte", "Pièces en attente de validation."),
          e("/ingest/connectors", "Connecteurs de collecte", "Sources de pièces branchées au cabinet."),
          e("/documents", "Gestion documentaire", "Tous les documents des dossiers."),
          e("/documents/generation", "Génération de documents", "Documents produits à partir des données du dossier."),
          e("/data-center", "Centre de données", "Imports de données du dossier."),
        ],
      },
      {
        titre: "Banque et rapprochement",
        ecrans: [
          e("/comptabilite/releves-bancaires", "Relevés bancaires des dossiers", "Relevés importés, par dossier."),
          e("/comptabilite/rapprochement-bancaire", "Rapprochement bancaire", "Pointer la banque avec la comptabilité."),
          e("/comptabilite/rapprochement-ia", "Rapprochement assisté", "Propositions automatiques de rapprochement."),
          e("/banking", "Banque et lettrage", "Comptes bancaires et lettrage."),
        ],
      },
      {
        titre: "Révision et contrôle",
        ecrans: [
          e("/comptabilite/revision", "Révision des comptes", "Révision par cycle et dossier de travail."),
          e("/comptabilite/revision/print", "Rapport de révision (impression)"),
          e("/comptabilite/revue-analytique", "Revue analytique", "Variations à expliquer d'une période à l'autre."),
          e("/comptabilite/revue-imputations", "Revue des imputations", "Écritures mal imputées à corriger."),
          e("/comptabilite/health-scores", "Santé des dossiers", "Indicateur de qualité de chaque dossier."),
          e("/comptabilite/health-report", "Rapport santé", "Rapport de santé financière à remettre au client."),
          e("/diagnostic", "Diagnostic du dossier", "Synthèse de la situation d'un client."),
          e("/cockpit", "Cockpit du client", "Vue d'ensemble d'un dossier client."),
          e("/comptabilite/tableau-bord-pme", "Tableau de bord PME", "Indicateurs clés d'une PME."),
          e("/comptabilite/reporting", "Reporting comptable", "Tableaux de synthèse du dossier."),
          e("/reporting/pdf-generator", "Rapports au format PDF", "Composer un rapport à remettre."),
        ],
      },
      {
        titre: "Comptabilités particulières",
        ecrans: [
          e("/ebnl", "Associations et ONG", "Comptabilité des entités à but non lucratif."),
          e("/secteur-public", "Secteur public", "Établissements et entreprises publics."),
          e("/formes-juridiques", "GIE, coopératives et autres formes", "Règles propres à chaque forme juridique."),
          e("/comptabilite/stocks", "Stocks", "Valorisation et dépréciation des stocks."),
          e("/comptabilite/credit-bail", "Crédit-bail", "Retraitement des contrats de location-financement."),
          e("/comptabilite/smt", "Système minimal de trésorerie", "Comptabilité de trésorerie des très petites entités."),
          e("/analytique", "Comptabilité analytique", "Sections, budgets et répartitions."),
          e("/industries/manufacturing", "Industrie", "Portefeuille de clients industriels."),
          e("/industries/manufacturing/costing", "Coûts de revient industriels"),
          e("/industries/manufacturing/machinery", "Parc de machines"),
        ],
      },
    ],
  },
  {
    id: "cloture",
    titre: "Clôture et états financiers",
    accroche: "Clôturer le mois et l'exercice, produire le bilan, le compte de résultat et la liasse.",
    famille: "coeur",
    icone: "FileSpreadsheet",
    couleur: "#0e7490",
    essentiels: ["/comptabilite/cloture-mensuelle", "/comptabilite/cloture-annuelle", "/etats-financiers", "/comptabilite/liasse-fiscale", "/reporting/plaquette-annuelle"],
    groupes: [
      {
        titre: "Clôtures",
        ecrans: [
          e("/comptabilite/cloture-mensuelle", "Clôture mensuelle guidée", "Les étapes de fin de mois, dans l'ordre."),
          e("/comptabilite/cloture-continue", "Clôture en continu", "Où en est chaque dossier pour le mois en cours, mis à jour chaque jour."),
          e("/comptabilite/periodes", "Périodes et verrouillage", "Verrouiller un mois, clôturer l'exercice."),
          e("/comptabilite/cloture-annuelle", "Clôture annuelle guidée", "Inventaire, écritures de fin d'exercice, à-nouveaux."),
          e("/comptabilite/cloture-collaborative", "Clôture avec le client", "Liste de contrôle partagée par cycle."),
          e("/comptabilite/cut-off", "Rattachement des charges et produits", "Écritures de régularisation et extournes."),
          e("/comptabilite/indemnites-fin-carriere", "Indemnités de fin de carrière", "Évaluation de la provision."),
        ],
      },
      {
        titre: "États financiers",
        ecrans: [
          e("/etats-financiers", "États financiers SYSCOHADA", "Synthèse des états du dossier."),
          e("/etats-financiers/import", "Import d'une balance", "Partir d'une balance existante."),
          e("/etats-financiers/bilan", "Bilan", "Actif et passif, comparatif N et N-1."),
          e("/etats-financiers/resultat", "Compte de résultat", "Charges, produits et soldes de gestion."),
          e("/etats-financiers/tft", "Tableau des flux de trésorerie"),
          e("/etats-financiers/config", "Paramètres des états"),
          e("/etats-financiers/print/bilan", "Bilan (impression)"),
          e("/etats-financiers/print/resultat", "Compte de résultat (impression)"),
          e("/etats-financiers/print/tft", "Flux de trésorerie (impression)"),
        ],
      },
      {
        titre: "Liasse et documents de fin d'exercice",
        ecrans: [
          e("/comptabilite/liasse-fiscale", "Liasse fiscale", "Liasse SYSCOHADA produite depuis la comptabilité."),
          e("/liasse/mapping", "Correspondance balance et liasse", "Affecter les comptes aux rubriques."),
          e("/liasse/validateur-coherence", "Contrôles de cohérence", "Incohérences à corriger avant dépôt."),
          e("/liasse/bouclage", "Bouclage de la liasse", "Vérifier que tout s'équilibre."),
          e("/comptabilite/export-liasse", "Liasse du dossier", "Liasse tirée de la balance, contrôlée et exportable en Excel."),
          e("/liasse/rapport-gestion", "Rapport de gestion", "Rapport à présenter à l'assemblée."),
          e("/reporting/plaquette-annuelle", "Plaquette annuelle", "Comptes annuels mis en forme pour le client."),
          e("/comptabilite/syscoa-migration", "Passage du SYSCOA au SYSCOHADA", "Reprise d'une ancienne balance."),
        ],
      },
    ],
  },
  {
    id: "fiscalite",
    titre: "Fiscalité et déclarations",
    accroche: "Suivre les obligations, préparer la TVA et l'impôt, déposer et se défendre en contrôle.",
    famille: "coeur",
    icone: "Receipt",
    couleur: "#b45309",
    essentiels: ["/fiscalite", "/fiscalite/obligations", "/fiscalite/declaration-tva", "/fiscalite/cadrage-tva", "/declarations", "/fiscalite/resultat-fiscal"],
    groupes: [
      {
        titre: "Obligations et déclarations",
        ecrans: [
          e("/fiscalite", "Fiscalité et calendrier", "Calculs d'impôts et échéances."),
          e("/fiscalite/obligations", "Obligations fiscales", "Ce que chaque dossier doit déclarer, et quand."),
          e("/fiscalite/obligations-pays", "Obligations par pays", "Référentiel par pays et ajouts du cabinet, avec leur texte."),
          e("/fiscalite/declaration-tva", "Déclaration de TVA et d'IS", "Projet calculé sur les écritures validées du dossier, enregistré au suivi des déclarations."),
          e("/fiscalite/calendrier-dossier", "Calendrier fiscal du dossier", "Échéances de l'exercice reliées au suivi des déclarations."),
          e("/declarations", "Déclarations", "Suivi des déclarations des dossiers."),
          e("/declarations/e-depot", "Dépôt en ligne", "Préparer le dépôt sur le portail de l'administration."),
          e("/fiscalite/validateur-edi", "Contrôle avant dépôt", "Vérifications bloquantes et fichier à déposer."),
          e("/fiscalite/quittance-ocr", "Quittances", "Lire et classer les quittances de paiement."),
          e("/fiscalite/attestation-brs", "Attestations de retenue à la source"),
          e("/fiscalite/drop-zone", "Dépôt de documents fiscaux"),
          e("/conformite/dashboard", "Suivi des obligations", "Tableau de suivi des obligations et déclarations."),
          e("/conformite/regles", "Règles fiscales en vigueur", "Règles versionnées utilisées par les calculs."),
        ],
      },
      {
        titre: "TVA et factures électroniques",
        ecrans: [
          e("/fiscalite/cadrage-tva", "Cadrage de la TVA", "TVA collectée et déductible rapprochée de la comptabilité."),
          e("/fiscalite/tva-uemoa", "TVA dans l'UEMOA", "Règles par pays et régimes spéciaux."),
          e("/fiscalite/prorata-tva", "Prorata de TVA", "Calcul et sécurisation du prorata de déduction."),
          e("/fiscalite/facturation-electronique", "Facturation électronique", "Factures normalisées et certifiées."),
          e("/fiscalite/efacture-reception", "Factures électroniques reçues"),
          e("/accompagnement/efacture", "Dispositifs de facture électronique", "Les systèmes nationaux de la zone."),
          e("/fiscalite/fec", "Contrôle du fichier des écritures"),
        ],
      },
      {
        titre: "Impôt sur les sociétés et optimisation",
        ecrans: [
          e("/fiscalite/resultat-fiscal", "Résultat fiscal", "Passage du résultat comptable au résultat fiscal."),
          e("/fiscalite/deficits-reportables", "Déficits reportables"),
          e("/fiscalite/dividendes-ircm", "Dividendes et retenue sur revenus de capitaux"),
          e("/fiscalite/optimisation-scenarios", "Scénarios d'optimisation", "Comparer plusieurs hypothèses d'impôt."),
          e("/fiscalite/optimization", "Pistes d'optimisation"),
          e("/analysis/tax-simulator", "Simulateur d'impôt"),
          e("/fiscalite/loi-finances", "Loi de finances", "Nouveautés fiscales et leur impact."),
          e("/fiscalite/alertes-loi-finances", "Alertes loi de finances par dossier", "Les mesures nouvelles qui concernent chaque client."),
          e("/fiscalite/code-investissements", "Code des investissements (Sénégal)", "Éligibilité d'un projet à l'agrément et pièces de la demande."),
          e("/fiscalite/visa-etats-financiers", "Visa des états financiers (Côte d'Ivoire)", "Programme de contrôles, points relevés et attestation."),
          e("/fiscalite/comparateur-regional", "Comparaison entre pays", "Pression fiscale dans la région."),
          e("/strategy/fiscal-mirror", "Comparateur de régimes"),
        ],
      },
      {
        titre: "Risques et contrôle fiscal",
        ecrans: [
          e("/fiscalite/sentinelle", "Sentinelle fiscale", "Alertes sur les risques fiscaux du portefeuille."),
          e("/fiscalite/matrice-risques", "Matrice des risques fiscaux"),
          e("/fiscalite/scanner-predictif", "Risque de contrôle fiscal", "Probabilité de contrôle d'un dossier."),
          e("/fiscalite/controle-defense", "Défense en contrôle fiscal", "Préparer les réponses à l'administration."),
          e("/compliance/tax-audit", "Registre des contrôles fiscaux"),
          e("/strategy/radar", "Veille fiscale", "Impact des nouveaux textes sur le portefeuille."),
          e("/fiscalite/assistant-source", "Assistant fiscal sourcé", "Réponses avec références aux textes."),
        ],
      },
      {
        titre: "International et douane",
        ecrans: [
          e("/fiscalite/conventions", "Conventions fiscales"),
          e("/fiscalite/prix-transfert", "Prix de transfert"),
          e("/fiscalite/local-file-pt", "Documentation des prix de transfert"),
          e("/douanes/simulateur", "Droits de douane", "Calcul des droits à l'importation."),
          e("/douanes/simulateur/print", "Simulation douanière (impression)"),
          e("/douanes/zlecaf", "Zone de libre-échange africaine", "Choisir le régime douanier le plus avantageux."),
          e("/compliance/customs", "Contentieux douaniers"),
          e("/strategy/zone-franche", "Zones franches"),
        ],
      },
    ],
  },
  {
    id: "paie",
    titre: "Paie et social",
    accroche: "Établir les bulletins, contrôler la paie, payer les salariés et suivre le social.",
    famille: "coeur",
    icone: "Users",
    couleur: "#7c3aed",
    essentiels: ["/payroll", "/payroll/anomaly-detection", "/payroll/espace-salaries", "/mobile-money/bulk-payout"],
    groupes: [
      {
        titre: "Paie",
        ecrans: [
          e("/payroll", "Paie", "Bulletins, cotisations et écritures de paie."),
          e("/payroll/cadrage", "Cadrage de la paie", "Rapprocher la paie, les déclarations et la comptabilité."),
          e("/payroll/parametres-pays", "Paramètres de paie par pays", "Cotisations et barème des pays sans moteur intégré, validés par un expert."),
          e("/payroll/anomaly-detection", "Contrôle de la paie", "Anomalies détectées sur les bulletins."),
          e("/payroll/indemnites", "Indemnités", "Calcul des indemnités de départ."),
          e("/payroll/avances", "Acomptes, prêts et retenues", "Avances et prêts aux salariés, saisies et cessions retenues sur le net."),
          e("/payroll/comptabilite", "Paie → comptabilité", "Écritures de salaires par organisme, règlements, avances, reversements, concordance."),
          e("/accompagnement/paie-multipayes", "Paie multi-pays", "Règles de paie des pays de la zone."),
        ],
      },
      {
        titre: "Salariés et paiements",
        ecrans: [
          e("/payroll/espace-salaries", "Espace salarié", "Bulletins mis à disposition des salariés."),
          e("/mobile-money/bulk-payout", "Paiements groupés", "Payer les salaires par mobile money."),
          e("/expense-notes", "Notes de frais", "Saisie et contrôle des notes de frais."),
        ],
      },
    ],
  },
  {
    id: "audit",
    titre: "Audit, commissariat aux comptes et conformité",
    accroche: "Mener les missions d'audit, contrôler les écritures et respecter les obligations anti-blanchiment.",
    famille: "coeur",
    icone: "ShieldCheck",
    couleur: "#be123c",
    essentiels: ["/audit/missions", "/audit/score-risque", "/audit/circularisation", "/audit/controle-etats", "/compliance/kyc-screening"],
    groupes: [
      {
        titre: "Missions d'audit",
        ecrans: [
          e("/audit/missions", "Missions d'audit", "Planification et dossier de la mission."),
          e("/cac", "Commissariat aux comptes", "Les mandats de commissariat."),
          e("/cac/dossiers", "Dossiers annuels des mandats", "Continuité, fraude, risques, estimations, lettres et revue de qualité."),
          e("/cac/qualite", "Gestion de la qualité du cabinet", "Système ISQM 1 : risques, surveillance, déficiences, évaluation annuelle."),
          e("/cac/dossier-inspection", "Préparer un contrôle de l'Ordre", "Indépendance, formation, acceptation des clients, mandats et ISQM, avec les manques."),
          e("/cac/independance", "Indépendance", "Déclarations annuelles et menaces sur les mandats."),
          e("/secteurs/packs", "Packs sectoriels", "Microfinance, assurance CIMA, coopératives, finance islamique, industries extractives."),
          e("/cac/calendrier", "Calendrier légal des mandats", "États au commissaire, rapports et assemblée d'approbation."),
          e("/cac/alerte", "Procédure d'alerte", "Étapes, courriers et délais de l'Acte uniforme."),
          e("/cac/revelations", "Révélation des faits délictueux", "Registre confidentiel, analyse et décision motivée."),
          e("/audit/cac-suite", "Poste de travail du commissaire"),
          e("/audit/dossier-travail", "Dossier de travail"),
          e("/audit/prep-kit", "Préparation de la mission", "Liste des documents à demander."),
          e("/audit/rapport-cac", "Rapport du commissaire aux comptes"),
          e("/audit/groupe", "Audit de groupe"),
          e("/corporate/audit-assurance", "Missions d'assurance"),
          e("/audit-legal", "Audit légal assisté", "Analyse du fichier des écritures."),
          e("/audit/ai-reasoning", "Assistant d'audit", "Aide sur les feuilles de travail."),
        ],
      },
      {
        titre: "Méthode et missions d'assurance",
        ecrans: [
          e("/audit/methode", "Méthode d'audit reliée", "Seuils, risques par assertion, programme, feuilles maîtresses, anomalies, budget, revue et signature."),
          e("/audit/echantillonnage", "Échantillonnage (ISA 530)", "Taille calculée, tirage reproductible, évaluation et extrapolation."),
          e("/audit/controle-interne", "Contrôle interne et contrôles informatiques", "Processus, cheminements, tests des contrôles, lettre des faiblesses."),
          e("/audit/autres-missions", "Examen limité, procédures convenues, attestations", "Missions d'assurance autres que l'audit légal."),
          e("/audit/bailleurs", "Projets financés par les bailleurs", "Budget de la convention, éligibilité des dépenses, état certifié."),
          e("/audit/audit-interne", "Audit interne externalisé", "Plan pluriannuel fondé sur les risques et suivi des recommandations."),
        ],
      },
      {
        titre: "Contrôles et tests",
        ecrans: [
          e("/audit/score-risque", "Score de risque des écritures", "Les écritures à examiner en priorité."),
          e("/audit/fraud-detection", "Détection des anomalies", "Analyse du fichier des écritures."),
          e("/audit/forensique-jet", "Tests sur les écritures de journal"),
          e("/audit/scanner-benford", "Loi de Benford", "Répartition anormale des montants."),
          e("/audit/ia-risks", "Risques détectés"),
          e("/audit/circularisation", "Confirmations externes", "Demandes aux banques, clients et fournisseurs."),
          e("/audit/snip-to-source", "Pièces liées aux écritures"),
          e("/audit/controle-etats", "Contrôle des états et annexes"),
          e("/audit/tie-out", "Contrôle d'intégrité de la clôture"),
          e("/audit/conventions-reglementees", "Conventions réglementées"),
          e("/audit/remunerations-dirigeants", "Rémunérations des dirigeants"),
          e("/audit/fixed-assets", "Immobilisations", "Inventaire des immobilisations."),
          e("/audit/fixed-assets/print", "Inventaire des immobilisations (impression)"),
          e("/audit/fixed-assets/print-labels", "Étiquettes des immobilisations"),
          e("/inventaire", "Inventaires physiques"),
        ],
      },
      {
        titre: "Anti-blanchiment et conformité",
        ecrans: [
          e("/compliance/kyc-screening", "Connaissance du client", "Vérifications anti-blanchiment."),
          e("/compliance/kyc", "Dossiers d'identification"),
          e("/compliance/id-verify", "Vérification d'identité"),
          e("/compliance/financial-crime", "Criblage des personnes"),
          e("/compliance/rbe", "Bénéficiaires effectifs"),
          e("/analysis/deep", "Enquête sur un dossier", "Liens entre clients, factures et intervenants."),
          e("/analysis/deep/war-room", "Cellule d'enquête"),
          e("/compliance", "Revue de conformité", "Contrôle au regard des textes."),
          e("/compliance/uemoa-score", "Conformité aux règles régionales"),
          e("/compliance/governance/heatmap", "Carte des risques de gouvernance"),
          e("/qualite-cabinet", "Qualité du cabinet", "Contrôle qualité interne."),
        ],
      },
      {
        titre: "Expertise judiciaire",
        ecrans: [
          e("/expert-judiciaire", "Expertise judiciaire"),
          e("/expert-judiciaire/tribunaux", "Missions auprès des tribunaux"),
        ],
      },
    ],
  },

  // ───────────────────────── Le cabinet et ses clients ─────────────────────────
  {
    id: "clients",
    titre: "Clients et relation",
    accroche: "Le portefeuille, l'accueil des nouveaux clients, les échanges et le portail client.",
    famille: "cabinet",
    icone: "Users",
    couleur: "#2563eb",
    essentiels: ["/clients", "/clients/new", "/demandes", "/messagerie", "/portal/dashboard"],
    groupes: [
      {
        titre: "Portefeuille",
        ecrans: [
          e("/clients", "Clients", "Le portefeuille et la fiche de chaque client."),
          e("/clients/new", "Nouveau client", "Créer un dossier client."),
          e("/clients/scoring", "Analyse du portefeuille", "Clients à risque et à potentiel."),
          e("/clients/synthese-mensuelle", "Tableau de bord mensuel des clients"),
          e("/annuaire", "Annuaire", "Contacts du cabinet et des clients."),
        ],
      },
      {
        titre: "Accueil des clients",
        ecrans: [
          e("/onboarding", "Accueil des nouveaux clients", "Les étapes d'entrée en relation."),
          e("/onboarding/digital", "Entrée en relation en ligne", "Le client remplit son dossier à distance."),
        ],
      },
      {
        titre: "Échanges",
        ecrans: [
          e("/demandes", "Demandes aux clients", "Pièces et informations à obtenir."),
          e("/clients/rappels", "Rappels aux clients"),
          e("/messagerie", "Messagerie"),
          e("/emails", "Boîte mail de l'équipe"),
          e("/communications", "Communications", "Campagnes et messages groupés."),
          e("/collaboration/requests", "Suivi des demandes"),
          e("/collaboration/triage", "Tri des demandes"),
          e("/collaboration/workspaces", "Espaces partagés"),
        ],
      },
      {
        titre: "Portail client",
        ecrans: [
          e("/portal/dashboard", "Portail du client", "Ce que voit le client dans son espace."),
          e("/portal/saisie", "Saisie par le client"),
          e("/portal/custom-dashboard", "Tableau de bord personnalisé du client"),
          e("/portal/tpe-client", "Portails clients", "Activer, ouvrir, copier ou couper le portail de chaque dossier."),
          e("/portal", "Accès au portail"),
        ],
      },
    ],
  },
  {
    id: "missions",
    titre: "Missions, temps et honoraires",
    accroche: "Lettres de mission, temps passés, facturation, encaissement et rentabilité.",
    famille: "cabinet",
    icone: "Briefcase",
    couleur: "#0369a1",
    essentiels: ["/missions", "/lettres-mission", "/timesheets", "/billing", "/billing/recouvrement"],
    groupes: [
      {
        titre: "Missions",
        ecrans: [
          e("/missions", "Missions et tâches", "Toutes les missions et leur avancement."),
          e("/missions/new", "Nouvelle mission"),
          e("/missions/creation", "Création guidée de mission"),
          e("/missions/planning", "Planning des missions"),
          e("/missions/changements", "Avenants"),
          e("/production/dashboard", "Production du cabinet", "Charge et avancement des équipes."),
          e("/production/planning", "Planning de production"),
          e("/production/analytics", "Analyse de la production"),
          e("/management/capacity-planning", "Plan de charge de l'équipe"),
        ],
      },
      {
        titre: "Lettres de mission et propositions",
        ecrans: [
          e("/lettres-mission", "Lettres de mission"),
          e("/lettres-mission/new", "Nouvelle lettre de mission"),
          e("/signatures", "Signature électronique", "Faire signer à distance."),
          e("/signature", "Vérifier une signature"),
          e("/signature/lettres-mission", "Lettres de mission à signer"),
          e("/commercial/propositions-en-ligne", "Propositions en ligne"),
          e("/commercial/proposals", "Propositions commerciales"),
          e("/prospects", "Prospects"),
          e("/cabinet/opportunites", "Opportunités de missions"),
          e("/appels-offres", "Appels d'offres"),
          e("/appels-offres/bibliotheque", "Bibliothèque de réponses"),
        ],
      },
      {
        titre: "Temps et budgets",
        ecrans: [
          e("/timesheets", "Feuilles de temps"),
          e("/time-entry", "Saisie des temps"),
          e("/missions/timesheets", "Temps par mission"),
          e("/missions/budget", "Budgets des missions"),
          e("/missions/budget-sentinel", "Alertes de dépassement"),
          e("/missions/boni-mali", "Boni et mali des missions"),
          e("/cabinet/encours", "Encours et budgets"),
        ],
      },
      {
        titre: "Facturation et rentabilité",
        ecrans: [
          e("/billing", "Facturation des honoraires"),
          e("/billing/new", "Nouvelle facture"),
          e("/billing/recouvrement", "Recouvrement des honoraires"),
          e("/missions/rentabilite-dossiers", "Rentabilité du cabinet"),
        ],
      },
    ],
  },
  {
    id: "pilotage",
    titre: "Pilotage du cabinet",
    accroche: "Votre journée, l'agenda, l'activité de l'équipe et les indicateurs du cabinet.",
    famille: "cabinet",
    icone: "Gauge",
    couleur: "#334155",
    essentiels: ["/inbox", "/secretariat", "/agenda", "/dashboard/partner", "/reporting/mensuel", "/supervision/timeline"],
    groupes: [
      {
        titre: "Secrétariat et assistanat",
        ecrans: [
          e("/secretariat", "Secrétariat : ce qui attend aujourd'hui", "Courrier, appels, rendez-vous, dépôts, pièces, impayés et questions de clients."),
          e("/secretariat/courrier", "Registre du courrier", "Courrier reçu et envoyé, lu par l'IA, affecté et suivi."),
          e("/secretariat/appels", "Appels et messages", "Prise de message, rappels, réponse WhatsApp préparée."),
          e("/secretariat/rendez-vous", "Rendez-vous en ligne et comptes rendus", "Créneaux réservés par les clients, comptes rendus rédigés par l'IA."),
          e("/secretariat/modeles", "Modèles de courriers", "Attestations, demandes de délai, réponses à l'administration."),
          e("/secretariat/accueil", "Accueil des nouveaux clients", "Parcours d'entrée en relation étape par étape."),
          e("/secretariat/depots", "Registre des dépôts", "Déclarations à déposer et accusés conservés."),
          e("/secretariat/forfaits", "Forfaits d'honoraires", "Factures périodiques préparées en brouillon."),
          e("/secretariat/questions", "Questions des clients", "Réponses préparées à partir du dossier."),
          e("/secretariat/charge", "Tableau de charge", "Charge de chaque collaborateur et réaffectations proposées."),
          e("/secretariat/controle", "Préparation d'un contrôle fiscal", "Déclarations, preuves de dépôt et pièces de la période."),
          e("/secretariat/archivage", "Archivage et durées de conservation", "Politique de conservation et documents arrivés à échéance."),
        ],
      },
      {
        titre: "Ma journée",
        ecrans: [
          e("/inbox", "Boîte de réception", "Tout ce qui demande votre attention."),
          e("/mobile", "Ma journée sur mobile"),
          e("/dashboard/morning-brief", "Point du matin"),
          e("/agenda", "Agenda partagé"),
          e("/workflows", "Circuits de validation"),
          e("/procedures", "Procédures du cabinet"),
          e("/writing", "Rédaction"),
        ],
      },
      {
        titre: "Personnel du cabinet",
        ecrans: [
          e("/rh/tableau-de-bord", "Tableau de bord RH", "Effectif, rotation, absentéisme, masse salariale, formation, entretiens, échéances."),
          e("/rh", "Personnel et contrats", "L'équipe du cabinet : contrats, échéances, soldes de congés, dossier interne."),
          e("/rh/formations", "Plan de formation", "Formations prévues et réalisées, heures et budget par collaborateur."),
          e("/rh/evaluations", "Entretiens d'évaluation", "Grille pondérée, objectifs, commentaires du collaborateur."),
          e("/rh/competences", "Matrice des compétences", "Niveaux par collaborateur, cibles, dépendances à une seule personne."),
          e("/rh/conges", "Congés et absences", "Demandes, validation, soldes et planning de l'équipe."),
          e("/rh/remuneration", "Rémunérations et émoluments", "Primes paramétrables et répartition du résultat entre associés."),
          e("/rh/couts", "Coûts horaires réels", "Coût complet par collaborateur, tiré de la paie."),
          e("/rh/paie", "Paie du cabinet", "Paie du personnel sur le dossier interne et sa comptabilisation."),
          e("/rh/parametres", "Paramètres RH", "Associés, validation, temps, congés, portefeuilles, comptes de paie."),
        ],
      },
      {
        titre: "Indicateurs",
        ecrans: [
          e("/dashboard/partner", "Tableau de bord des associés"),
          e("/dashboard/executive", "Tableau de bord de direction"),
          e("/cabinet/kpi-direction", "Indicateurs de direction"),
          e("/cabinet/partner", "Gouvernance du cabinet"),
          e("/dashboard/confidentiel", "Indicateurs confidentiels"),
          e("/reporting/mensuel", "Rapport mensuel de pilotage"),
          e("/management/controlling", "Contrôle de gestion du cabinet"),
          e("/management/practice", "Gestion du cabinet"),
          e("/expenses", "Dépenses du cabinet"),
        ],
      },
      {
        titre: "Équipe et activité",
        ecrans: [
          e("/supervision/timeline", "Activité en direct", "Ce que fait l'équipe, en temps réel."),
          e("/regionalisation", "Bureaux et pays", "Synchronisation entre les bureaux."),
        ],
      },
    ],
  },

  // ───────────────────────────── Aller plus loin ─────────────────────────────
  {
    id: "conseil",
    titre: "Conseil et financement",
    accroche: "Analyser, prévoir la trésorerie, valoriser et monter les dossiers de financement.",
    famille: "plus",
    icone: "TrendingUp",
    couleur: "#15803d",
    essentiels: ["/cabinet/rapport-dirigeant", "/analysis/cash-forecast-13s", "/conseil/previsions", "/conseil/projets", "/cabinet/benchmark-sectoriel", "/accompagnement/financement-bancaire"],
    groupes: [
      {
        titre: "Analyse financière",
        ecrans: [
          e("/cabinet/rapport-dirigeant", "Rapport au dirigeant", "Synthèse financière à présenter au client."),
          e("/analysis/financial", "Analyse financière"),
          e("/analysis/financial/health-radar", "Radar de santé financière"),
          e("/analysis/financial/stress-simulator", "Tests de résistance"),
          e("/analysis/dupont-waterfall", "Rentabilité et cascade de trésorerie"),
          e("/analysis/credit-insights", "Analyse crédit"),
          e("/analysis/clients/radar", "Radar des clients"),
          e("/analysis/tiers", "Analyse des tiers"),
          e("/cabinet/benchmark-sectoriel", "Comparaison sectorielle", "Le dossier face aux entreprises du même secteur."),
          e("/cabinet/benchmark-inter-cabinets", "Référentiel inter-cabinets", "Le dossier face aux dossiers anonymes d'autres cabinets (adhésion volontaire)."),
          e("/cabinet/annuaire-confreres", "Annuaire des confrères", "Trouver un correspondant, un renfort ou un co-commissaire dans l'espace OHADA."),
          e("/benchmarking", "Comparaisons"),
          e("/agents/cfo-storytelling", "Synthèse financière commentée"),
        ],
      },
      {
        titre: "Trésorerie et prévisions",
        ecrans: [
          e("/tresorerie/cfo-stress-test", "Résistance de la trésorerie"),
          e("/analysis/cash-forecast", "Prévision de trésorerie"),
          e("/analysis/cash-forecast-13s", "Trésorerie à 13 semaines"),
          e("/conseil/previsions", "Prévisions à trois états", "Bilan, résultat et trésorerie prévisionnels."),
          e("/conseil/projets", "Études & Business plans", "Étude de marché, modèle financier, business plan rédigé, financement."),
          e("/conseil/credits", "Dossiers de crédit", "Petites entreprises : activité prouvée par la trésorerie, montant raisonnable, garanties, pièces."),
          e("/strategy/business-plan", "Simulateur de business plan"),
          e("/strategy/simulator", "Simulateur de stratégie"),
        ],
      },
      {
        titre: "Valorisation et opérations",
        ecrans: [
          e("/valorisation/transmission", "Valorisation et transmission"),
          e("/valorisation/transmission/print", "Rapport de valorisation (impression)"),
          e("/advisory/evaluation", "Évaluation d'entreprise"),
          e("/advisory/due-diligence", "Audit d'acquisition"),
          e("/investment", "Investissement et rapprochements"),
          e("/strategy/fundraising", "Levée de fonds"),
          e("/strategy/fonds-impact", "Fonds d'impact"),
          e("/strategy/wealth", "Patrimoine du dirigeant"),
          e("/strategy/devises", "Devises"),
          e("/strategy/risque-change", "Risque de change"),
          e("/advisory/esg", "Rapport extra-financier"),
          e("/advisory/scoring-esg-brvm", "Notation extra-financière"),
          e("/bi/sustainability", "Indicateurs de durabilité"),
        ],
      },
      {
        titre: "Missions de conseil récurrentes",
        ecrans: [
          e("/conseil/daf", "Direction financière à temps partagé", "Pack mensuel : budget, réel, N-1, écarts commentés, indicateurs."),
          e("/conseil/recommandations", "Suivi des recommandations", "Plan d'actions partagé avec le client sur son portail."),
          e("/conseil/diagnostic", "Diagnostic d'entreprise", "Questionnaire, score par domaine, plan d'actions."),
          e("/conseil/audit-social", "Audit social et conformité RH", "Contrats, registres, paie, cotisations, relations sociales."),
          e("/conseil/remuneration-dirigeant", "Rémunération du dirigeant et coût d'embauche", "Salaire ou dividendes, coût complet d'un salarié."),
          e("/conseil/point-mort", "Seuil de rentabilité et prix de vente", "Point mort, marge de sécurité, simulation prix et volume."),
          e("/conseil/choix-logiciel", "Choix d'un logiciel de gestion", "Cahier des charges pondéré, comparaison, planning."),
          e("/conseil/retournement", "Restructuration et retournement", "Signaux, passif par créancier, échéancier, orientation."),
          e("/conseil/lettre-mission", "Lettre de mission de conseil", "Livrables datés et mode d'honoraires."),
        ],
      },
      {
        titre: "Financement",
        ecrans: [
          e("/financement", "Accompagnement au financement", "Du bon guichet à la décision, et la préparation aux investisseurs."),
          e("/financement/guichets", "Où déposer ce dossier ?", "Guichets adaptés au besoin du client, sourcés et datés."),
          e("/financement/demandes", "Suivi des demandes de financement", "Banques, garanties, fonds : relances, décisions et levée de fonds."),
          e("/financement/affacturage", "Affacturage", "Factures clients cessibles, contrats, cessions et écritures proposées."),
          e("/financement/investisseurs", "Préparation aux investisseurs", "Diagnostic, salle de données partagée par lien, suivi de la levée."),
          e("/accompagnement", "Accompagnement des entreprises"),
          e("/accompagnement/financement-bancaire", "Dossier de crédit bancaire"),
          e("/accompagnement/comparateur-financement", "Comparateur de financements"),
          e("/accompagnement/optimiseur-remboursement", "Plan de remboursement"),
          e("/accompagnement/marches-publics", "Marchés publics"),
          e("/fintech/credit", "Dossier de crédit"),
          e("/fintech/credit-bceao", "Notation bancaire"),
          e("/fintech/scoring", "Score de solvabilité"),
          e("/fintech/scoring-pme", "Notation des PME"),
          e("/fintech/warrants", "Gages et warrants"),
          e("/fintech/marketplace", "Offres de financement"),
        ],
      },
    ],
  },
  {
    id: "groupes",
    titre: "Groupes et juridique",
    accroche: "Consolider les groupes, passer aux normes IFRS et tenir le secrétariat juridique.",
    famille: "plus",
    icone: "Building2",
    couleur: "#4338ca",
    essentiels: ["/comptabilite/journal/groupes", "/corporate/consolidation", "/corporate/entity-hub", "/legal/ag-generator", "/governance"],
    groupes: [
      {
        titre: "Groupes et consolidation",
        ecrans: [
          e("/comptabilite/journal/groupes", "Multisociété", "Regrouper les sociétés d'un même groupe."),
          e("/comptabilite/journal/consolidation", "Consolidation de dossiers"),
          e("/corporate/consolidation", "Consolidation SYSCOHADA"),
          e("/corporate/consolidation/audcif", "Règles de consolidation"),
          e("/corporate/conversion-ifrs", "Passage aux normes IFRS"),
          e("/corporate/entity-hub", "Sociétés du groupe"),
          e("/corporate/entity-hub/print", "Registre des sociétés (impression)"),
          e("/corporate/performance", "Performance du groupe"),
        ],
      },
      {
        titre: "Juridique",
        ecrans: [
          e("/governance", "Gouvernance et assemblées"),
          e("/legal/ag-generator", "Procès-verbaux d'assemblée"),
          e("/legal/actes", "Rédaction d'actes"),
          e("/legal/drafting", "Rédaction juridique"),
          e("/legal/controleur-legalite", "Contrôle de légalité"),
          e("/legal/reconstitution-capitaux-propres", "Reconstitution des capitaux propres"),
          e("/legal/recouvrement", "Recouvrement judiciaire"),
          e("/aupcap/prevention", "Prévention des difficultés"),
          e("/corporate/fusion", "Fusions et scissions"),
          e("/corporate/legal-archive", "Archives juridiques"),
          e("/library", "Bibliothèque OHADA"),
          e("/library/ohada-cite", "Citations des textes OHADA"),
          e("/library/clause-bank", "Banque de clauses"),
        ],
      },
    ],
  },
  {
    id: "tpe",
    titre: "TPE et mobile money",
    accroche: "Suivre les petites entreprises, leurs relevés Wave et Orange Money, et leurs pièces.",
    famille: "plus",
    icone: "Smartphone",
    couleur: "#ea580c",
    essentiels: ["/comptabilite/tpe-dashboard", "/mobile-money/import-releve", "/mobile-money/rapprochement", "/comptabilite/pieces-a-reclamer"],
    groupes: [
      {
        titre: "Petites entreprises",
        ecrans: [
          e("/comptabilite/tpe-dashboard", "Abonnés TPE", "Le portefeuille des très petites entreprises."),
          e("/comptabilite/tpe-processing", "Traitement automatique des pièces TPE"),
          e("/comptabilite/informel", "Cahier de caisse", "Comptabilité simplifiée."),
          e("/accompagnement/entreprenant", "Statut de l'entreprenant"),
          e("/comptabilite/pieces-a-reclamer", "Pièces à réclamer"),
          e("/dashboard/whatsapp-bot", "Assistant WhatsApp"),
          e("/agents/whatsapp-collector", "Collecte par WhatsApp"),
          e("/nexus/whatsapp", "WhatsApp et IA"),
        ],
      },
      {
        titre: "Mobile money et paiements",
        ecrans: [
          e("/mobile-money", "Mobile money"),
          e("/mobile-money/import-releve", "Import des relevés Wave et Orange Money"),
          e("/mobile-money/rapprochement", "Rapprochement mobile money"),
          e("/fintech/mobile-money", "Contrôle du mobile money"),
          e("/fintech/payments", "Paiements mobile money"),
          e("/fintech/encaissement-liens", "Liens et QR codes de paiement"),
        ],
      },
    ],
  },
  {
    id: "ia",
    titre: "Assistants IA",
    accroche: "Des agents qui préparent la clôture, pointent les pièces et répondent à vos questions.",
    famille: "plus",
    icone: "Bot",
    couleur: "#9333ea",
    essentiels: ["/agents/analyste", "/agents/missions", "/agents/planificateur", "/agents", "/collegue-ia"],
    groupes: [
      {
        titre: "Agents",
        ecrans: [
          e("/agents", "Équipe d'agents", "Tous les agents du cabinet."),
          e("/agents/analyste", "Agent analyste", "Chiffres du mois, points d'attention et note vérifiée."),
          e("/agents/planificateur", "Agent planificateur", "Trois scénarios de trésorerie et des actions à proposer."),
          e("/agents/parametrage", "Agent de paramétrage", "Comptes manquants et règles d'imputation à valider."),
          e("/agents/missions", "Missions planifiées", "Un travail récurrent confié à un agent, rapport dans la boîte de réception."),
          e("/agents/procedures", "Routines automatiques", "Vos routines (relances, clôture, alertes), exécutées par les agents et journalisées."),
          e("/agents/connaissances", "Connaissances du cabinet", "Procédures, modèles et vocabulaire que les agents respectent."),
          e("/agents/orchestrateur", "Supervision des agents"),
          e("/comptabilite/agent-cloture", "Agent de clôture mensuelle"),
          e("/agents/sentinel-cloture", "Surveillance de la clôture"),
          e("/agents/pointage", "Agent de pointage"),
          e("/agents/risques", "Agent des risques d'audit"),
          e("/agents/fiscal-defender", "Agent de défense fiscale"),
          e("/agents/personnalises", "Agents personnalisés", "Écrire ses propres agents en français."),
        ],
      },
      {
        titre: "Assistants",
        ecrans: [
          e("/assistant", "Assistant expert"),
          e("/assistant/cocounsel", "Assistant juridique et fiscal"),
          e("/collegue-ia", "Collègue IA", "Prépare vos rendez-vous et vos priorités."),
          e("/nexus-go", "Assistant vocal"),
          e("/data/nexus-link", "Connexion des données"),
          e("/settings/ai", "Niveau et crédits IA"),
        ],
      },
    ],
  },

  // ───────────────────────────── Paramètres et aide ─────────────────────────────
  {
    id: "parametres",
    titre: "Paramètres et aide",
    accroche: "Réglages du cabinet, utilisateurs, sécurité, reprise de données, formation et aide.",
    famille: "plateforme",
    icone: "Settings",
    couleur: "#475569",
    essentiels: ["/aide", "/settings", "/settings/cabinet", "/comptabilite/migration", "/academie"],
    groupes: [
      {
        titre: "Cabinet et utilisateurs",
        ecrans: [
          e("/settings", "Paramètres"),
          e("/settings/cabinet", "Fiche du cabinet"),
          e("/settings/admin", "Utilisateurs et droits"),
          e("/abonnement", "Abonnement"),
          e("/tarifs", "Tarifs"),
          e("/partenaires", "Programme partenaire"),
        ],
      },
      {
        titre: "Sécurité",
        ecrans: [
          e("/settings/security", "Sécurité"),
          e("/settings/double-authentification", "Double authentification"),
          e("/settings/journal-connexions", "Journal des connexions"),
          e("/settings/securite-cabinet", "Sécurité du cabinet"),
          e("/securite", "Sécurité et confidentialité"),
        ],
      },
      {
        titre: "Reprise de données et intégrations",
        ecrans: [
          e("/comptabilite/migration", "Reprise depuis un autre logiciel"),
          e("/settings/api-keys", "Clés d'accès et API"),
          e("/settings/connecteurs", "Facture électronique et paiements", "Certification FNE (Côte d'Ivoire), paiement instantané PI-SPI."),
          e("/developpeurs", "Documentation de l'API"),
        ],
      },
      {
        titre: "Formation et aide",
        ecrans: [
          e("/academie", "Académie Cabinet 360"),
          e("/academie/certificat", "Mon certificat"),
          e("/academie/equipe", "Formation de l'équipe"),
          e("/training/academy", "Formations"),
          e("/training/catalog", "Catalogue des formations"),
          e("/training/courses", "Cours"),
          e("/training/quiz", "Quiz"),
          e("/training/roadmaps", "Parcours de formation"),
          e("/training/certificates", "Certifications"),
          e("/training/instructors", "Formateurs"),
          e("/training/community", "Communauté"),
          e("/documentation", "Documentation"),
          e("/aide", "Comment faire… ?", "Posez une question, l'assistant indique l'écran et le parcours."),
          e("/couverture", "Couverture par pays", "Ce que Cabinet 360 couvre dans chaque pays de l'espace OHADA."),
          e("/verifier-certificat", "Vérifier une attestation", "Contrôler l'authenticité d'une attestation de formation de l'académie."),
          e("/aide/support", "Assistance", "Écrire à l'équipe Cabinet 360 et suivre vos demandes."),
          e("/documentation/manuel", "Aide et support"),
          e("/documentation/full-manual", "Manuel complet"),
          e("/documentation/full-manual/pdf-export", "Manuel complet (PDF)"),
          e("/documentation/full", "Documentation détaillée"),
          e("/documentation/welcome-pack", "Guide de bienvenue"),
          e("/documentation/release-notes", "Nouveautés"),
          e("/documentation/training-manuals", "Manuels de formation"),
          e("/documentation/training-manuals/pdf-export", "Manuels de formation (PDF)"),
          e("/documentation/training-catalog", "Catalogue de formation"),
          e("/documentation/success-stories", "Exemples d'utilisation"),
          e("/documentation/success-stories/pdf-export", "Exemples d'utilisation (PDF)"),
          e("/documentation/brochure", "Brochure"),
          e("/documentation/lettre", "Lettre d'information"),
          e("/plan", "Plan de tous les écrans"),
        ],
      },
      {
        titre: "Gestion de la plateforme (opérateurs)",
        ecrans: [
          e("/backoffice", "Back-office de la plateforme"),
          e("/admin/prospects", "Prospects et essais"),
          e("/admin/demo", "Cabinets de démonstration"),
          e("/admin/erreurs", "Erreurs de l'application"),
        ],
      },
    ],
  },
];

/**
 * Écrans volontairement hors classement : pages publiques et techniques,
 * alias qui redirigent vers un autre écran (déjà classé), accueil.
 */
export const ECRANS_HORS_UNIVERS = new Set([
  // Écrans fictifs redirigés vers leur équivalent réel.
  ...Object.keys(ECRANS_REMPLACES),
  "/", "/bi", "/admin/saas", "/desinscription", "/statut", "/univers", "/parcours", "/login", "/deconnexion", "/mot-de-passe-oublie", "/cabinet-indisponible", "/tableau-de-bord-essai",
  "/mes-espaces", "/decouvrir", "/outils", "/conditions", "/confidentialite", "/mentions-legales", "/accord-traitement",
  "/preparation", "/presentation",
  // Alias (redirections)
  "/academy", "/academy/lms", "/advisory", "/credit-insights", "/analysis/cash-flow-predictive", "/audit", "/audit/ai-assisted",
  "/audit/forensic", "/audit/intelligence", "/audit-forensique", "/audit/dossier-complet", "/ohada-library", "/bi/finthesis-reporting",
  "/comptabilite/revision-cycles", "/comptabilite/connecteurs-factures", "/kyc", "/liasse-fiscale", "/production", "/bank-reconciliation", "/reporting", "/simulator",
  "/supervision", "/dashboard", "/nexus", "/nexus-legal", "/valorisation", "/billing/relances", "/comptabilite",
]);

// ───────────────────────────── Parcours guidés ─────────────────────────────

export const PARCOURS: Parcours[] = [
  {
    id: "tenir-un-dossier",
    titre: "Tenir la comptabilité d'un dossier",
    pour: "Le travail courant d'un collaborateur sur un dossier.",
    univers: "tenue",
    duree: "6 étapes",
    etapes: [
      { titre: "Ouvrir le dossier du client", href: "/clients", aide: "Choisissez le client dans le portefeuille." },
      { titre: "Collecter les pièces", href: "/pieces/smart-ingestion", aide: "Les pièces reçues sont lues et classées automatiquement." },
      { titre: "Importer les relevés bancaires", href: "/comptabilite/releves-bancaires", aide: "Déposez les relevés : les doublons sont écartés." },
      { titre: "Saisir et valider les écritures", href: "/comptabilite/journal", aide: "Saisie guidée par type d'opération, puis validation." },
      { titre: "Rapprocher la banque", href: "/comptabilite/rapprochement-bancaire", aide: "Pointez les mouvements bancaires avec la comptabilité." },
      { titre: "Contrôler les imputations", href: "/comptabilite/revue-imputations", aide: "Corrigez les écritures signalées avant la clôture." },
    ],
  },
  {
    id: "cloturer-le-mois",
    titre: "Clôturer le mois",
    pour: "Arrêter une période et la verrouiller.",
    univers: "cloture",
    duree: "4 étapes",
    etapes: [
      { titre: "Suivre la clôture guidée", href: "/comptabilite/cloture-mensuelle", aide: "La liste des contrôles de fin de mois, dans l'ordre." },
      { titre: "Rattacher charges et produits", href: "/comptabilite/cut-off", aide: "Passez les régularisations de la période." },
      { titre: "Expliquer les variations", href: "/comptabilite/revue-analytique", aide: "Repérez ce qui a anormalement varié." },
      { titre: "Verrouiller la période", href: "/comptabilite/journal", aide: "Onglet « Périodes & clôture » du journal comptable." },
    ],
  },
  {
    id: "cloturer-l-exercice",
    titre: "Clôturer l'exercice et produire les comptes",
    pour: "De l'inventaire à la liasse et à la plaquette remise au client.",
    univers: "cloture",
    duree: "6 étapes",
    etapes: [
      { titre: "Lancer la clôture annuelle guidée", href: "/comptabilite/cloture-annuelle", aide: "Inventaire, écritures de fin d'exercice, à-nouveaux." },
      { titre: "Réviser les comptes", href: "/comptabilite/revision", aide: "Révision par cycle et dossier de travail." },
      { titre: "Contrôler le bilan", href: "/etats-financiers/bilan", aide: "Actif, passif et comparatif avec l'exercice précédent." },
      { titre: "Produire la liasse fiscale", href: "/comptabilite/liasse-fiscale", aide: "La liasse est construite depuis la comptabilité." },
      { titre: "Vérifier la cohérence", href: "/liasse/validateur-coherence", aide: "Corrigez les incohérences avant le dépôt." },
      { titre: "Remettre la plaquette", href: "/reporting/plaquette-annuelle", aide: "Les comptes annuels mis en forme pour le client." },
    ],
  },
  {
    id: "declarer-la-tva",
    titre: "Préparer et déposer la TVA",
    pour: "La déclaration périodique, contrôlée avant le dépôt.",
    univers: "fiscalite",
    duree: "4 étapes",
    etapes: [
      { titre: "Voir les obligations du mois", href: "/fiscalite/obligations", aide: "Ce que chaque dossier doit déclarer." },
      { titre: "Préparer la déclaration de TVA", href: "/fiscalite/declaration-tva", aide: "Projet du mois calculé sur les écritures validées." },
      { titre: "Cadrer la TVA", href: "/fiscalite/cadrage-tva", aide: "TVA collectée et déductible rapprochée des comptes." },
      { titre: "Contrôler avant le dépôt", href: "/fiscalite/validateur-edi", aide: "Les contrôles bloquants, puis le fichier à déposer." },
      { titre: "Suivre la déclaration", href: "/declarations", aide: "Statut et échéance de chaque déclaration." },
    ],
  },
  {
    id: "faire-la-paie",
    titre: "Faire la paie du mois",
    pour: "Des bulletins au paiement des salariés.",
    univers: "paie",
    duree: "4 étapes",
    etapes: [
      { titre: "Établir les bulletins", href: "/payroll", aide: "Bulletins, cotisations et écritures de paie." },
      { titre: "Contrôler la paie", href: "/payroll/anomaly-detection", aide: "Les anomalies à vérifier avant de payer." },
      { titre: "Mettre les bulletins à disposition", href: "/payroll/espace-salaries", aide: "Chaque salarié reçoit son lien personnel." },
      { titre: "Payer les salariés", href: "/mobile-money/bulk-payout", aide: "Paiement groupé par mobile money." },
    ],
  },
  {
    id: "nouveau-client",
    titre: "Accueillir un nouveau client",
    pour: "De la création du dossier à la lettre de mission signée.",
    univers: "clients",
    duree: "5 étapes",
    etapes: [
      { titre: "Créer le dossier", href: "/clients/new", aide: "Identité, NINEA, RCCM, forme juridique." },
      { titre: "Vérifier le client", href: "/compliance/kyc-screening", aide: "Obligations de vigilance anti-blanchiment." },
      { titre: "Rédiger la lettre de mission", href: "/lettres-mission/new", aide: "Modèle prérempli avec le dossier." },
      { titre: "Faire signer", href: "/signatures", aide: "Signature électronique à distance." },
      { titre: "Ouvrir son espace client", href: "/onboarding", aide: "Le client dépose ses pièces dans son portail." },
    ],
  },
  {
    id: "facturer-honoraires",
    titre: "Facturer et encaisser les honoraires",
    pour: "Des temps passés à l'encaissement.",
    univers: "missions",
    duree: "4 étapes",
    etapes: [
      { titre: "Vérifier les temps passés", href: "/timesheets", aide: "Les temps de l'équipe par dossier." },
      { titre: "Émettre la facture", href: "/billing/new", aide: "Facture d'honoraires avec les taxes applicables." },
      { titre: "Proposer le paiement mobile", href: "/fintech/encaissement-liens", aide: "Lien ou QR code Wave et Orange Money." },
      { titre: "Relancer les impayés", href: "/billing/recouvrement", aide: "Les factures en retard et les relances." },
    ],
  },
  {
    id: "mission-audit",
    titre: "Mener une mission d'audit",
    pour: "Du plan de mission au rapport du commissaire aux comptes.",
    univers: "audit",
    duree: "5 étapes",
    etapes: [
      { titre: "Planifier la mission", href: "/audit/missions", aide: "Équipe, calendrier et dossier de mission." },
      { titre: "Cibler les écritures à risque", href: "/audit/score-risque", aide: "Les écritures à examiner en priorité." },
      { titre: "Envoyer les confirmations", href: "/audit/circularisation", aide: "Banques, clients et fournisseurs." },
      { titre: "Contrôler les états et annexes", href: "/audit/controle-etats", aide: "Cohérence des états financiers." },
      { titre: "Rédiger le rapport", href: "/audit/rapport-cac", aide: "Rapport du commissaire aux comptes." },
    ],
  },
  {
    id: "suivre-une-tpe",
    titre: "Suivre une TPE au mobile money",
    pour: "Une comptabilité simple à partir des relevés Wave et Orange Money.",
    univers: "tpe",
    duree: "4 étapes",
    etapes: [
      { titre: "Ouvrir le portefeuille TPE", href: "/comptabilite/tpe-dashboard", aide: "Les petites entreprises suivies par le cabinet." },
      { titre: "Importer le relevé mobile money", href: "/mobile-money/import-releve", aide: "Relevé Wave ou Orange Money du mois." },
      { titre: "Rapprocher les opérations", href: "/mobile-money/rapprochement", aide: "Frais et comptes d'attente traités." },
      { titre: "Réclamer les pièces manquantes", href: "/comptabilite/pieces-a-reclamer", aide: "Relance du client, par WhatsApp si besoin." },
    ],
  },
  {
    id: "veille-automatique",
    titre: "Mettre un dossier sous veille automatique",
    pour: "Recevoir chaque mois l'analyse d'un dossier sans y penser.",
    univers: "ia",
    duree: "4 étapes",
    etapes: [
      { titre: "Décrire vos habitudes au cabinet", href: "/agents/connaissances", aide: "Vocabulaire, procédures : les agents les respecteront." },
      { titre: "Essayer l'agent analyste", href: "/agents/analyste", aide: "Lancez-le une fois sur le dossier pour voir le rapport." },
      { titre: "Planifier la mission", href: "/agents/missions", aide: "Chaque lundi ou le 2 du mois, avec les destinataires." },
      { titre: "Lire les rapports", href: "/inbox", aide: "Les rapports arrivent dans votre boîte de réception." },
    ],
  },
  {
    id: "rendez-vous-conseil",
    titre: "Préparer un rendez-vous de conseil",
    pour: "Arriver chez le client avec une analyse claire.",
    univers: "conseil",
    duree: "4 étapes",
    etapes: [
      { titre: "Préparer le rapport au dirigeant", href: "/cabinet/rapport-dirigeant", aide: "La synthèse financière du dossier." },
      { titre: "Comparer au secteur", href: "/cabinet/benchmark-sectoriel", aide: "Le dossier face aux entreprises comparables." },
      { titre: "Projeter la trésorerie", href: "/analysis/cash-forecast-13s", aide: "Les treize prochaines semaines." },
      { titre: "Bâtir les prévisions", href: "/conseil/previsions", aide: "Bilan, résultat et trésorerie prévisionnels." },
    ],
  },
];

// ───────────────────────────── Fonctions utiles ─────────────────────────────

export const TOUS_ECRANS_UNIVERS: (EcranUnivers & { univers: string; groupe: string })[] = UNIVERS.flatMap((u) =>
  u.groupes.flatMap((g) => g.ecrans.map((x) => ({ ...x, univers: u.id, groupe: g.titre }))),
);

const PAR_HREF = new Map(TOUS_ECRANS_UNIVERS.map((x) => [x.href, x]));

export const ecranUnivers = (href: string) => PAR_HREF.get(href) ?? null;
export const universParId = (id: string) => UNIVERS.find((u) => u.id === id) ?? null;
export const parcoursParId = (id: string) => PARCOURS.find((p) => p.id === id) ?? null;
export const nombreEcrans = (u: Univers) => u.groupes.reduce((n, g) => n + g.ecrans.length, 0);
export const NOMBRE_ECRANS_UNIVERS = TOUS_ECRANS_UNIVERS.length;

/** Univers de l'écran ouvert (préfixe le plus long parmi les écrans classés). */
export function universDuChemin(pathname: string): Univers | null {
  const exact = PAR_HREF.get(pathname);
  if (exact) return universParId(exact.univers);
  const prefixe = TOUS_ECRANS_UNIVERS.filter((x) => x.href !== "/" && pathname.startsWith(x.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
  return prefixe ? universParId(prefixe.univers) : null;
}

const normaliser = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Recherche tolérante aux accents dans les libellés, descriptions, groupes et univers. */
export function chercherEcrans(texte: string, limite = 30) {
  const q = normaliser(texte.trim());
  if (!q) return [];
  const mots = q.split(/\s+/);
  return TOUS_ECRANS_UNIVERS.filter((x) => {
    const u = universParId(x.univers);
    const cible = normaliser(`${x.label} ${x.desc ?? ""} ${x.groupe} ${u?.titre ?? ""}`);
    return mots.every((m) => cible.includes(m));
  }).slice(0, limite);
}
