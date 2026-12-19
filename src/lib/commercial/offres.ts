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

// Grille unique, pour les cabinets comme pour les entreprises : trois niveaux
// payés par utilisateur et par mois, plus l'accès gratuit des cabinets inscrits
// à l'Ordre. Paiement annuel : 2 mois offerts.
export const PRIX_ESSENTIEL = 5_000;
export const PRIX_PRO = 10_000;
/** Niveau Complet : inclut la connexion aux modèles d'IA qu'utilisent les agents. */
export const PRIX_COMPLET = 50_000;
export const MOIS_OFFERTS_ANNUEL = 2;
export const prixAnnuel = (mensuel: number) => mensuel * (12 - MOIS_OFFERTS_ANNUEL);

/** Crédits IA compris chaque mois, par utilisateur (1 crédit = 1 XOF de traitement IA). */
export const CREDITS_IA_PAR_NIVEAU = { gratuit: 1_000, essentiel: 500, pro: 2_000, complet: 20_000 } as const;

// Noms historiques, utilisés par le programme partenaire : la PME prend le niveau Pro, la TPE le niveau Essentiel.
export const PRIX_PME_MENSUEL = PRIX_PRO;
export const PRIX_PME_ANNUEL = prixAnnuel(PRIX_PRO);
export const PRIX_TPE_MENSUEL = PRIX_ESSENTIEL;
export const TAUX_COMMISSION_PARTENAIRE = 0.2;
export const MOIS_OFFERTS_PME = 3;

const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;
const annuel = (n: number) => `${xof(prixAnnuel(n))} par an et par utilisateur (${MOIS_OFFERTS_ANNUEL} mois offerts)`;

export const OFFRE_GRATUITE: Offre = {
  id: "cabinet-gratuit",
  nom: "Accès cabinet",
  pourQui: "Cabinets inscrits à l'ONECCA et centres de gestion agréés",
  prix: "Gratuit",
  periode: "sans limite de dossiers",
  inclus: [
    "Tenue multi-dossiers et collecte des pièces",
    "Balance, états financiers et liasse SYSCOHADA",
    "Migration depuis azô, Sage, Odoo, FEC ou Excel",
    "Espace partagé avec chaque client",
    `${CREDITS_IA_PAR_NIVEAU.gratuit.toLocaleString("fr-FR")} crédits IA par mois`,
  ],
  cta: "Ouvrir mon cabinet",
};

export const NIVEAUX_PAYANTS: Offre[] = [
  {
    id: "essentiel",
    nom: "Essentiel",
    pourQui: "TPE, entreprenants et commerçants",
    prix: xof(PRIX_ESSENTIEL),
    periode: "par utilisateur et par mois",
    detailPrix: annuel(PRIX_ESSENTIEL),
    inclus: [
      "Cahier de caisse et système minimal de trésorerie",
      "Pièces envoyées par WhatsApp ou en photo, lues par l'IA",
      "Relevés Wave et Orange Money transformés en écritures",
      "Statut d'entreprenant et états simplifiés",
      "Livre des recettes, registre des achats et CGU calculée",
      "Espace partagé avec l'expert-comptable",
      `${CREDITS_IA_PAR_NIVEAU.essentiel.toLocaleString("fr-FR")} crédits IA par mois`,
    ],
    cta: "Commencer",
  },
  {
    id: "pro",
    nom: "Pro",
    pourQui: "PME, et collaborateurs de cabinet qui produisent et facturent",
    prix: xof(PRIX_PRO),
    periode: "par utilisateur et par mois",
    detailPrix: annuel(PRIX_PRO),
    inclus: [
      "Tout Essentiel",
      "Production, révision, clôture, liasse et états financiers",
      "Associations et ONG (SYCEBNL), entités publiques, GIE et coopératives",
      "Fiscalité, sentinelle fiscale, facture électronique, paie IPRES et CSS",
      "Facturation, relances des impayés et trésorerie",
      "Missions, temps, honoraires, lettres de mission et propositions en ligne",
      "Audit CAC, messagerie, visio et portails clients",
      `${CREDITS_IA_PAR_NIVEAU.pro.toLocaleString("fr-FR")} crédits IA par mois`,
    ],
    cta: "Essayer Pro",
  },
  {
    id: "complet",
    nom: "Complet · Agents IA",
    pourQui: "Cabinets et entreprises qui veulent une équipe d'agents IA",
    prix: xof(PRIX_COMPLET),
    periode: "par utilisateur et par mois, connexion IA comprise",
    detailPrix: annuel(PRIX_COMPLET),
    inclus: [
      "Tout Pro",
      "Équipe d'agents : clôture mensuelle sur tous les dossiers, pointage des pièces, risques d'audit",
      "Demandes aux clients contrôlées et relancées automatiquement",
      "Collègue IA, comptes rendus de réunion, agents personnalisés",
      "Score de risque de 100 % des écritures, audit de groupe ISA 600, consolidation",
      "Benchmark du portefeuille et conseil tarifaire",
      `Connexion aux modèles d'IA des agents comprise : ${CREDITS_IA_PAR_NIVEAU.complet.toLocaleString("fr-FR")} crédits IA par mois`,
    ],
    cta: "Essayer Complet",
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
