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

export const PRIX_PME_MENSUEL = 10_000;
export const PRIX_PME_ANNUEL = 100_000;
export const PRIX_TPE_MENSUEL = 5_000;
export const PRIX_CABINET_PRO_PAR_COLLABORATEUR = 25_000;
/** Formule Premium « équipe d'agents IA » : prix mensuel et prix mensuel en engagement annuel. */
export const PRIX_CABINET_PREMIUM_PAR_COLLABORATEUR = 45_000;
export const PRIX_CABINET_PREMIUM_ANNUEL_MENSUALISE = 39_000;
export const TAUX_COMMISSION_PARTENAIRE = 0.2;
export const MOIS_OFFERTS_PME = 3;

const xof = (n: number) => `${n.toLocaleString("fr-FR")} XOF`;

export const OFFRES_CABINET: Offre[] = [
  {
    id: "cabinet-essentiel",
    nom: "Cabinet Essentiel",
    pourQui: "Cabinets inscrits à l'ONECCA et centres de gestion agréés",
    prix: "Gratuit",
    periode: "sans limite de dossiers",
    inclus: [
      "Tenue multi-dossiers et collecte des pièces",
      "Balance, états financiers et liasse SYSCOHADA",
      "Migration depuis azô, Sage, Odoo, FEC ou Excel",
      "Espace partagé avec chaque PME cliente",
      "1 000 crédits IA par mois",
    ],
    cta: "Ouvrir mon cabinet",
  },
  {
    id: "cabinet-pro",
    nom: "Cabinet Pro",
    pourQui: "Cabinets qui veulent produire et facturer plus",
    prix: xof(PRIX_CABINET_PRO_PAR_COLLABORATEUR),
    periode: "par collaborateur et par mois",
    inclus: [
      "Tout Cabinet Essentiel",
      "Suivi des temps, honoraires et lettres de mission",
      "Paie & Social (IPRES, CSS)",
      "Audit CAC (FEC, ISA, Benford) et assistant IA",
      "5 000 crédits IA par collaborateur et par mois",
    ],
    cta: "Essayer Cabinet Pro",
  },
  {
    id: "cabinet-premium",
    nom: "Cabinet Premium · Agents IA",
    pourQui: "Cabinets qui veulent une équipe d'agents IA à leurs côtés",
    prix: xof(PRIX_CABINET_PREMIUM_PAR_COLLABORATEUR),
    periode: "par collaborateur et par mois",
    detailPrix: `${xof(PRIX_CABINET_PREMIUM_ANNUEL_MENSUALISE)} par mois en engagement annuel`,
    inclus: [
      "Tout Cabinet Pro",
      "Agent de clôture mensuelle sur tous les dossiers, chaque mois",
      "Demandes aux clients contrôlées et relancées automatiquement",
      "Pointage des pièces, score de risque de 100 % des écritures, risques d'audit suggérés",
      "Propositions en ligne, lettres de mission signées, facturation récurrente",
      "Collègue IA, comptes rendus de réunion, agents personnalisés",
      "Audit de groupe ISA 600 et benchmark du portefeuille",
      "15 000 crédits IA par collaborateur et par mois",
    ],
    cta: "Essayer Premium",
    mise: true,
  },
  {
    id: "cabinet-expert",
    nom: "Cabinet Expert",
    pourQui: "Cabinets d'audit et de conseil",
    prix: "Sur devis",
    periode: "à partir de 150 000 XOF par mois",
    inclus: [
      "Tout Cabinet Premium",
      "Consolidation SYSCOHADA",
      "Conseil : valorisation, business plan, dossier de crédit",
      "API et Developer Hub",
      "50 000 crédits IA par mois",
    ],
    cta: "Demander un devis",
  },
];

export const OFFRES_ENTREPRISE: Offre[] = [
  {
    id: "pme-essentiel",
    nom: "PME Essentiel",
    pourQui: "Dirigeants de PME suivies par un cabinet",
    prix: xof(PRIX_PME_MENSUEL),
    periode: "par mois",
    detailPrix: `${MOIS_OFFERTS_PME} mois offerts · ${xof(PRIX_PME_ANNUEL)} par an (2 mois offerts)`,
    inclus: [
      "Facturation et relances des impayés",
      "Pièces envoyées par WhatsApp ou photo",
      "Trésorerie et paiements Wave / Orange Money",
      "Espace partagé avec votre expert-comptable",
    ],
    cta: "Commencer gratuitement",
    mise: true,
  },
  {
    id: "tpe",
    nom: "TPE & entreprenant",
    pourQui: "Commerçants et très petites entreprises",
    prix: xof(PRIX_TPE_MENSUEL),
    periode: "par mois",
    inclus: [
      "Cahier de caisse et pièces par WhatsApp",
      "Système minimal de trésorerie (SMT)",
      "Statut d'entreprenant",
    ],
    cta: "Commencer",
  },
];

/** Commission mensuelle du cabinet partenaire pour un portefeuille de PME et TPE. */
export function commissionPartenaire(nbPme: number, nbTpe: number) {
  const pme = Math.max(0, Math.floor(nbPme));
  const tpe = Math.max(0, Math.floor(nbTpe));
  const abonnements = pme * PRIX_PME_MENSUEL + tpe * PRIX_TPE_MENSUEL;
  const mensuelle = Math.round(abonnements * TAUX_COMMISSION_PARTENAIRE);
  return { abonnements, mensuelle, annuelle: mensuelle * 12 };
}
