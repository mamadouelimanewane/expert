// ─────────────────────────────────────────────────────────────────────────────
// Tarification de l'IA : ce que coûte chaque appel et ce qu'on le revend.
//
// Unité vendue : le « crédit IA ». 1 crédit = 1 XOF de prix de vente.
// Prix de vente = coût réel du fournisseur (USD) × taux USD/XOF × marge.
//
// Les prix des fournisseurs viennent de leurs pages publiques (relevés le
// 17/12/2026) ; ils changent : on les surcharge sans redéployer le code avec
// IA_PRIX_JSON, et le taux et la marge avec IA_TAUX_USD_XOF et IA_MARGE.
// ─────────────────────────────────────────────────────────────────────────────

export type NiveauIA = "economique" | "equilibre" | "premium";
/** Exigence d'une tâche : « standard » part toujours au moins cher, « elevee » suit le niveau du cabinet. */
export type QualiteTache = "standard" | "elevee";

export type PrixModele = { entree: number; sortie: number }; // USD par million de jetons

/** Prix publics, USD par million de jetons (entrée / sortie). */
export const PRIX_MODELES: Record<string, PrixModele> = {
  "claude-opus-5": { entree: 5, sortie: 25 },
  "claude-opus-5-5": { entree: 4, sortie: 20 },
  "claude-sonnet-5": { entree: 2, sortie: 10 },
  "claude-sonnet-5-5": { entree: 2, sortie: 10 },
  "claude-haiku-5-5": { entree: 0.1, sortie: 0.5 },
  // DeepSeek facture double aux heures de pointe : on retient le tarif de pointe.
  "deepseek-flash": { entree: 0.3, sortie: 1.2 },
  "deepseek-v4-pro": { entree: 1.32, sortie: 3.96 },
};

/** Prix d'un modèle inconnu : celui du plus cher, pour ne jamais vendre à perte. */
const PRIX_INCONNU: PrixModele = { entree: 5, sortie: 25 };

function nombreEnv(nom: string, defaut: number) {
  const v = Number(process.env[nom]);
  return Number.isFinite(v) && v > 0 ? v : defaut;
}

export function tauxUsdXof() {
  return nombreEnv("IA_TAUX_USD_XOF", 600);
}
export function margeIA() {
  return nombreEnv("IA_MARGE", 2);
}

export function prixModele(modele: string): PrixModele {
  try {
    const surcharge = process.env.IA_PRIX_JSON ? JSON.parse(process.env.IA_PRIX_JSON) : null;
    if (surcharge?.[modele]?.entree >= 0 && surcharge?.[modele]?.sortie >= 0) return surcharge[modele];
  } catch {
    /* JSON invalide : prix par défaut */
  }
  // Un identifiant daté (claude-haiku-5-5-20261001) a le prix de sa famille.
  const famille = Object.keys(PRIX_MODELES).sort((a, b) => b.length - a.length).find((m) => modele.startsWith(m));
  return famille ? PRIX_MODELES[famille] : PRIX_INCONNU;
}

export function coutUsd(modele: string, jetonsEntree: number, jetonsSortie: number) {
  const p = prixModele(modele);
  return (Math.max(0, jetonsEntree) * p.entree + Math.max(0, jetonsSortie) * p.sortie) / 1_000_000;
}

/** Crédits débités pour un appel : au moins 1 dès qu'un jeton a été consommé. */
export function creditsPourAppel(modele: string, jetonsEntree: number, jetonsSortie: number) {
  const xof = coutUsd(modele, jetonsEntree, jetonsSortie) * tauxUsdXof() * margeIA();
  if (jetonsEntree + jetonsSortie <= 0) return 0;
  return Math.max(1, Math.ceil(xof));
}

// ── Choix du modèle ─────────────────────────────────────────────────────────

export const MODELES_ANTHROPIC: Record<NiveauIA, string> = {
  economique: process.env.IA_MODELE_ECONOMIQUE || "claude-haiku-5-5",
  equilibre: process.env.IA_MODELE_EQUILIBRE || "claude-sonnet-5-5",
  premium: process.env.ANTHROPIC_MODEL || "claude-opus-5",
};
export const MODELE_DEEPSEEK = process.env.DEEPSEEK_MODEL || "deepseek-flash";

export const NIVEAUX: { id: NiveauIA; nom: string; description: string }[] = [
  { id: "economique", nom: "Économique", description: "Modèle rapide et peu coûteux. Suffit pour classer, résumer et rédiger des textes courts." },
  { id: "equilibre", nom: "Équilibré", description: "Bon raisonnement comptable et fiscal pour un coût modéré. Recommandé." },
  { id: "premium", nom: "Premium", description: "Le modèle le plus fiable, pour les dossiers sensibles : contrôle fiscal, rapport CAC, appels d'offres importants." },
];

export function estNiveau(v: unknown): v is NiveauIA {
  return v === "economique" || v === "equilibre" || v === "premium";
}

/** Niveau effectif d'une tâche : une tâche standard ne paie jamais plus que l'économique. */
export function niveauEffectif(qualite: QualiteTache, niveauCabinet: NiveauIA): NiveauIA {
  return qualite === "standard" ? "economique" : niveauCabinet;
}

// ── Crédits inclus et packs ─────────────────────────────────────────────────

export type FormuleIA = "STARTER" | "PRO" | "PREMIUM" | "ENTERPRISE";

/**
 * Crédits IA inclus chaque mois (1 crédit = 1 XOF). Pour la formule Pro, le
 * montant est par collaborateur. Ordres de grandeur, au niveau Équilibré :
 * une facture lue ≈ 26 crédits, une revue analytique de balance ≈ 56, un résumé ≈ 1.
 */
// Correspondance avec la grille (src/lib/commercial/offres.ts) :
// STARTER = accès cabinet gratuit, PRO = niveau Pro, PREMIUM = niveau Complet (agents IA), ENTERPRISE = sur devis.
export const CREDITS_INCLUS: Record<FormuleIA, { base: number; parCollaborateur: number }> = {
  STARTER: { base: 1_000, parCollaborateur: 0 },
  PRO: { base: 0, parCollaborateur: 2_000 },
  PREMIUM: { base: 0, parCollaborateur: 20_000 },
  ENTERPRISE: { base: 50_000, parCollaborateur: 20_000 },
};

export function creditsInclus(formule: string, collaborateurs: number) {
  const f = CREDITS_INCLUS[(formule as FormuleIA)] ?? CREDITS_INCLUS.STARTER;
  return f.base + f.parCollaborateur * Math.max(1, Math.floor(collaborateurs || 1));
}

export type PackIA = { id: string; nom: string; credits: number; prix: number };

/** Packs vendus en plus : plus le pack est gros, plus le crédit est bon marché. */
export const PACKS_IA: PackIA[] = [
  { id: "pack-10k", nom: "Pack 10 000", credits: 10_000, prix: 10_000 },
  { id: "pack-50k", nom: "Pack 50 000", credits: 55_000, prix: 50_000 },
  { id: "pack-200k", nom: "Pack 200 000", credits: 240_000, prix: 200_000 },
];

/** Début du mois civil (UTC) : les crédits inclus se renouvellent le 1er. */
export function debutDuMois(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

/** Les quotas ne bloquent que si IA_QUOTAS=actif : pendant la phase test on mesure sans bloquer. */
export function quotasActifs() {
  return process.env.IA_QUOTAS === "actif";
}

export function soldeCredits(inclus: number, bonus: number, consommes: number) {
  return inclus + Math.max(0, bonus) - Math.max(0, consommes);
}

// ── Confidentialité ─────────────────────────────────────────────────────────

/**
 * Remplace les noms à protéger par des repères neutres avant l'envoi à un
 * fournisseur hors du cadre du cabinet, et rend la fonction qui les remet.
 */
export function masquerNoms(texte: string, noms: string[]) {
  const table: [string, string][] = [];
  let resultat = texte;
  const uniques = [...new Set(noms.map((n) => n.trim()).filter((n) => n.length >= 3))].sort((a, b) => b.length - a.length);
  uniques.forEach((nom, i) => {
    const repere = `[TIERS_${i + 1}]`;
    const motif = new RegExp(nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    if (motif.test(resultat)) {
      resultat = resultat.replace(motif, repere);
      table.push([repere, nom]);
    }
  });
  const restaurer = (t: string) => table.reduce((acc, [repere, nom]) => acc.split(repere).join(nom), t);
  return { texte: resultat, restaurer, nbMasques: table.length };
}

/**
 * Modèle de lecture d'images (pièces, balances scannées) : jamais sous le
 * niveau Équilibré, l'écriture manuscrite demande un modèle solide.
 */
export function modeleVision(niveau: NiveauIA) {
  return niveau === "premium" ? MODELES_ANTHROPIC.premium : MODELES_ANTHROPIC.equilibre;
}
export function niveauVision(niveau: NiveauIA): NiveauIA {
  return niveau === "premium" ? "premium" : "equilibre";
}

// ── Exemples pour la page Tarifs ────────────────────────────────────────────

/** Jetons typiques mesurés ou estimés par tâche (entrée, sortie). */
export const TACHES_TYPES: { id: string; nom: string; entree: number; sortie: number; qualite: QualiteTache | "vision" }[] = [
  { id: "piece", nom: "Lire une facture photographiée", entree: 3_000, sortie: 1_500, qualite: "vision" },
  { id: "imputation", nom: "Proposer l'imputation de 20 lignes Wave / Orange Money", entree: 3_000, sortie: 1_500, qualite: "standard" },
  { id: "resume", nom: "Résumer une conversation client", entree: 3_000, sortie: 400, qualite: "standard" },
  { id: "reponse", nom: "Rédiger un brouillon de réponse", entree: 3_000, sortie: 500, qualite: "elevee" },
  { id: "revue", nom: "Revue analytique rédigée d'une balance", entree: 8_000, sortie: 3_000, qualite: "elevee" },
  { id: "offre", nom: "Offre technique d'appel d'offres", entree: 20_000, sortie: 8_000, qualite: "elevee" },
];

/** Crédits d'une tâche type au niveau donné du cabinet. */
export function creditsTache(t: (typeof TACHES_TYPES)[number], niveau: NiveauIA) {
  const modele = t.qualite === "vision" ? modeleVision(niveau) : MODELES_ANTHROPIC[niveauEffectif(t.qualite, niveau)];
  return creditsPourAppel(modele, t.entree, t.sortie);
}
