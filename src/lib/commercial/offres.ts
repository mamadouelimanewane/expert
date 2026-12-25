// ─────────────────────────────────────────────────────────────────────────────
// Offres commerciales de Cabinet 360 (tarifs de lancement, HT, en XOF).
//
// Source unique des prix affichés sur /tarifs et utilisés par le simulateur du
// programme partenaire (/partenaires) : modifier un prix ici le change partout.
// ─────────────────────────────────────────────────────────────────────────────

export type Offre = {
  id: string;
  nom: string;
  pourQui: string;
  prix: string;
  periode: string;
  detailPrix?: string;
  inclus: string[];
  cta: string;
  mise?: boolean;
};

// Trois offres : Gratuit, Pro et Gold. Pro et Gold sont payées par utilisateur et par mois ;
// le paiement annuel offre 2 mois. Correspondance avec les formules en base : Gratuit = STARTER,
// Pro = PRO, Gold = PREMIUM (ENTERPRISE reste sur devis, avec les droits de Gold).
export const PRIX_PRO = 10_000;
/** Offre Gold : inclut les agents IA et la connexion aux modèles d'IA qu'ils utilisent. */
export const PRIX_GOLD = 50_000;
export const MOIS_OFFERTS_ANNUEL = 2;
export const prixAnnuel = (mensuel: number) => mensuel * (12 - MOIS_OFFERTS_ANNUEL);
/** Offre Gratuit : plafonds, levés pour les cabinets inscrits à l'Ordre après vérification. */
export const LIMITES_GRATUIT = { utilisateurs: 1, dossiers: 3 } as const;

/** Crédits IA compris chaque mois, par utilisateur (1 crédit = 1 XOF de traitement IA). */
export const CREDITS_IA_PAR_NIVEAU = { gratuit: 1_000, pro: 2_000, gold: 20_000, essentiel: 2_000, complet: 20_000 } as const;

// Noms historiques conservés pour les écrans qui les importent.
export const PRIX_COMPLET = PRIX_GOLD;
export const PRIX_ESSENTIEL = PRIX_PRO;
export const PRIX_PME_MENSUEL = PRIX_PRO;
export const PRIX_PME_ANNUEL = prixAnnuel(PRIX_PRO);
export const PRIX_TPE_MENSUEL = PRIX_PRO;
export const TAUX_COMMISSION_PARTENAIRE = 0.2;
export const MOIS_OFFERTS_PME = 3;

const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;
const annuel = (n: number) => `${xof(prixAnnuel(n))} par an et par utilisateur (${MOIS_OFFERTS_ANNUEL} mois offerts)`;

export const OFFRE_GRATUITE: Offre = {
  id: "gratuit",
  nom: "Gratuit",
  pourQui: "Pour démarrer : entreprenants, petites structures, essai de la plateforme",
  prix: "Gratuit",
  periode: `${LIMITES_GRATUIT.utilisateurs} utilisateur, ${LIMITES_GRATUIT.dossiers} dossiers`,
  detailPrix: "Cabinets inscrits à l'Ordre et centres de gestion agréés : dossiers sans limite, sur justificatif",
  inclus: [
    "Journal comptable SYSCOHADA, balance, grand livre et états",
    "Saisie guidée, lecture des pièces, relevés bancaires et mobile money",
    "Système minimal de trésorerie, SYCEBNL pour les associations",
    "Espace partagé avec chaque client",
    `${CREDITS_IA_PAR_NIVEAU.gratuit.toLocaleString("fr-FR")} crédits IA par mois`,
  ],
  cta: "Commencer gratuitement",
};

export const NIVEAUX_PAYANTS: Offre[] = [
  {
    id: "pro",
    nom: "Pro",
    pourQui: "PME et cabinets qui produisent, révisent et facturent",
    prix: xof(PRIX_PRO),
    periode: "par utilisateur et par mois",
    detailPrix: annuel(PRIX_PRO),
    inclus: [
      "Tout Gratuit, utilisateurs et dossiers sans limite",
      "Production, révision, clôture, tableau des flux, liasse et passage fiscal",
      "TVA approfondie, déclarations, calendrier fiscal, paie IPRES et CSS",
      "Immobilisations, emprunts, analytique, budgets et situations mensuelles",
      "ONG, GIE, coopératives et multisociété",
      "Facturation, relances, missions, temps et honoraires",
      "Audit CAC, circularisation, messagerie et portails clients",
      `${CREDITS_IA_PAR_NIVEAU.pro.toLocaleString("fr-FR")} crédits IA par mois et par utilisateur`,
    ],
    cta: "Passer à Pro",
  },
  {
    id: "gold",
    nom: "Gold",
    pourQui: "Cabinets et groupes qui veulent une équipe d'agents IA",
    prix: xof(PRIX_GOLD),
    periode: "par utilisateur et par mois, connexion IA comprise",
    detailPrix: annuel(PRIX_GOLD),
    inclus: [
      "Tout Pro",
      "Agents IA : clôture mensuelle sur tous les dossiers, pointage des pièces, risques d'audit",
      "Demandes aux clients contrôlées et relancées automatiquement",
      "Collègue IA, comptes rendus de réunion, agents personnalisés",
      "Score de risque de toutes les écritures, audit de groupe, consolidation",
      "Benchmark du portefeuille et conseil tarifaire",
      `${CREDITS_IA_PAR_NIVEAU.gold.toLocaleString("fr-FR")} crédits IA par mois et par utilisateur`,
    ],
    cta: "Passer à Gold",
    mise: true,
  },
];

/** Hors grille : grands groupes, réseaux de cabinets, besoins d'intégration. */
export const OFFRE_SUR_DEVIS = {
  nom: "Grands groupes et réseaux de cabinets",
  texte: "Plus de 25 utilisateurs, plusieurs pays, API et intégrations sur mesure, hébergement ou volume d'IA particuliers : sur devis.",
};

// Compatibilité : anciens regroupements utilisés par d'autres écrans.
export const OFFRES_CABINET: Offre[] = [OFFRE_GRATUITE, ...NIVEAUX_PAYANTS];
export const OFFRES_ENTREPRISE: Offre[] = NIVEAUX_PAYANTS;

/** Commission mensuelle du cabinet partenaire pour un portefeuille de PME et TPE. */
export function commissionPartenaire(nbPme: number, nbTpe: number) {
  const pme = Math.max(0, Math.floor(nbPme));
  const tpe = Math.max(0, Math.floor(nbTpe));
  const abonnements = pme * PRIX_PME_MENSUEL + tpe * PRIX_TPE_MENSUEL;
  const mensuelle = Math.round(abonnements * TAUX_COMMISSION_PARTENAIRE);
  return { abonnements, mensuelle, annuelle: mensuelle * 12 };
}
