// ─────────────────────────────────────────────────────────────────────────────
// Commissariat aux comptes — règles pures.
//
// • Obligation de nommer un CAC (Acte uniforme OHADA sur les sociétés
//   commerciales, AUSCGIE) : toujours pour la SA ; pour la SARL (art. 376) et,
//   par renvoi, la SAS, au-delà de deux des trois seuils suivants à la clôture :
//   total du bilan > 125 M FCFA, chiffre d'affaires > 250 M FCFA, effectif
//   permanent > 50 personnes.
// • Indépendance : le cabinet qui tient la comptabilité d'une société ne peut
//   pas en certifier les comptes.
// • Échéances d'un mandat, seuil de signification, échantillonnage en unités
//   monétaires.
// Les durées de mandat et les délais d'assemblée sont des valeurs par défaut
// à confirmer selon les statuts et le texte en vigueur ; l'écran le rappelle.
// ─────────────────────────────────────────────────────────────────────────────

export const SEUILS_SARL = { totalBilan: 125_000_000, chiffreAffaires: 250_000_000, effectif: 50 } as const;

export const FORMES = ["SA", "SAS", "SASU", "SARL", "SARLU", "SUARL", "SNC", "SCS", "GIE", "SCOOP", "ASSOCIATION", "EI", "AUTRE"] as const;
export type Forme = (typeof FORMES)[number];

export function normaliserForme(x: string | null | undefined): Forme | null {
  const f = (x ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  if (!f) return null;
  if (f === "SAU" || f === "SA") return "SA";
  if (f === "SAS" || f === "SASU") return f;
  if (["SARL", "SARLU", "SUARL"].includes(f)) return f as Forme;
  return (FORMES as readonly string[]).includes(f) ? (f as Forme) : "AUTRE";
}

export type Indicateurs = { totalBilan: number | null; chiffreAffaires: number | null; effectif: number | null };

/** Total du bilan (actif net) et chiffre d'affaires estimés à partir d'une balance SYSCOHADA. */
export function indicateursBalance(lignes: { numero: string; debit: number; credit: number }[]): { totalBilan: number; chiffreAffaires: number } {
  let actif = 0; let ca = 0;
  const parCompte = new Map<string, number>();
  for (const l of lignes) {
    const n = String(l.numero).replace(/\s/g, "");
    if (!/^\d/.test(n)) continue;
    parCompte.set(n, (parCompte.get(n) ?? 0) + (Number(l.debit) || 0) - (Number(l.credit) || 0));
  }
  for (const [n, solde] of parCompte) {
    const c = n[0];
    if (c === "2" || c === "3") actif += solde; // les amortissements et dépréciations (28, 29, 39) sont créditeurs et viennent en déduction
    else if (c === "4") actif += n.startsWith("49") ? solde : Math.max(0, solde); // seuls les comptes de tiers débiteurs sont à l'actif
    else if (c === "5") actif += n.startsWith("59") ? solde : Math.max(0, solde);
    if (n.startsWith("70")) ca -= solde;
  }
  return { totalBilan: Math.round(Math.max(0, actif)), chiffreAffaires: Math.round(Math.max(0, ca)) };
}

export type Obligation = { obligatoire: boolean | null; motif: string; criteres: { libelle: string; valeur: number | null; seuil: number; depasse: boolean | null }[] };

export function cacObligatoire(forme: Forme | null, ind: Indicateurs): Obligation {
  const criteres = [
    { libelle: "Total du bilan", valeur: ind.totalBilan, seuil: SEUILS_SARL.totalBilan },
    { libelle: "Chiffre d'affaires", valeur: ind.chiffreAffaires, seuil: SEUILS_SARL.chiffreAffaires },
    { libelle: "Effectif permanent", valeur: ind.effectif, seuil: SEUILS_SARL.effectif },
  ].map((c) => ({ ...c, depasse: c.valeur == null ? null : c.valeur > c.seuil }));
  if (!forme) return { obligatoire: null, motif: "Forme juridique non renseignée.", criteres };
  if (forme === "SA") return { obligatoire: true, motif: "Une société anonyme doit toujours avoir un commissaire aux comptes.", criteres };
  if (!["SARL", "SARLU", "SUARL", "SAS", "SASU"].includes(forme)) return { obligatoire: false, motif: `Pas d'obligation générale pour la forme ${forme} (vérifier les textes particuliers et les statuts).`, criteres };
  const depasses = criteres.filter((c) => c.depasse === true).length;
  const inconnus = criteres.filter((c) => c.depasse === null).length;
  if (depasses >= 2) return { obligatoire: true, motif: `${depasses} seuils sur 3 dépassés à la clôture.`, criteres };
  if (depasses + inconnus >= 2) return { obligatoire: null, motif: "Données incomplètes : l'obligation dépend des critères non renseignés.", criteres };
  return { obligatoire: false, motif: "Moins de deux seuils dépassés.", criteres };
}

/** Prospect à démarcher, ou incompatibilité si le cabinet tient déjà la comptabilité. */
export function opportuniteMandat(o: Obligation, contexte: { aDejaUnCac: boolean; cabinetTientLaCompta: boolean; cabinetEstDejaCac: boolean }) {
  if (o.obligatoire !== true) return { statut: "NON_CONCERNE" as const, texte: o.obligatoire === null ? "À vérifier" : "Non concerné" };
  if (o.obligatoire && o.criteres) {
    if (contexte.cabinetEstDejaCac) return { statut: "EN_PORTEFEUILLE" as const, texte: "Mandat déjà détenu par le cabinet" };
    if (contexte.cabinetTientLaCompta) return { statut: "INCOMPATIBLE" as const, texte: "Le cabinet tient la comptabilité : il ne peut pas être CAC. Recommandez un confrère, proposez une mission compatible." };
    if (contexte.aDejaUnCac) return { statut: "POURVU" as const, texte: "CAC déjà nommé par la société" };
  }
  return { statut: "A_PROPOSER" as const, texte: "Obligation de nommer un CAC : mandat à proposer" };
}

/** Durée par défaut du mandat en exercices, à confirmer selon les statuts. */
export function dureeParDefaut(forme: Forme | null): number {
  return forme === "SA" ? 6 : 3;
}

export type Mandat = { premierExercice: number; nbExercices: number; moisCloture: number; jourCloture: number };

/** Échéances par exercice : clôture, AG au plus tard 6 mois après, rapports 15 jours avant l'AG. */
export function echeancesMandat(m: Mandat, aujourdHui: Date) {
  const exercices = Array.from({ length: Math.max(1, Math.min(m.nbExercices, 12)) }, (_, i) => {
    const annee = m.premierExercice + i;
    const cloture = new Date(Date.UTC(annee, m.moisCloture - 1, m.jourCloture));
    // Six mois après la clôture, borné à la fin du mois (31 décembre → 30 juin, et non 1er juillet).
    const ag = new Date(Date.UTC(annee, m.moisCloture - 1 + 6, 1));
    ag.setUTCDate(Math.min(m.jourCloture, new Date(Date.UTC(annee, m.moisCloture - 1 + 7, 0)).getUTCDate()));
    const rapports = new Date(ag.getTime() - 15 * 86_400_000);
    const statut = aujourdHui > ag ? "PASSE" : aujourdHui > cloture ? "EN_COURS" : "A_VENIR";
    return { exercice: annee, cloture, rapports, ag, statut, dernier: i === m.nbExercices - 1 };
  });
  const prochain = exercices.find((e) => e.statut !== "PASSE") ?? null;
  const dernier = exercices[exercices.length - 1];
  const joursAvantFin = Math.ceil((dernier.ag.getTime() - aujourdHui.getTime()) / 86_400_000);
  return { exercices, prochain, finMandat: dernier.ag, renouvellementAPreparer: joursAvantFin >= 0 && joursAvantFin <= 240, termine: joursAvantFin < 0 };
}

export const BASES_SIGNIFICATION = {
  RESULTAT: { libelle: "Résultat avant impôt", min: 5, max: 10 },
  CHIFFRE_AFFAIRES: { libelle: "Chiffre d'affaires", min: 0.5, max: 1 },
  TOTAL_ACTIF: { libelle: "Total de l'actif", min: 1, max: 2 },
  CAPITAUX_PROPRES: { libelle: "Capitaux propres", min: 1, max: 5 },
  DEPENSES: { libelle: "Total des dépenses (entités sans but lucratif, projets)", min: 1, max: 2 },
} as const;
export type BaseSignification = keyof typeof BASES_SIGNIFICATION;

/** Seuils de planification (ISA 320) : signification, seuil de planification, anomalies manifestement insignifiantes. */
export function seuils(base: BaseSignification, valeur: number, pourcent: number, risque: "FAIBLE" | "MOYEN" | "ELEVE") {
  const b = BASES_SIGNIFICATION[base];
  const p = Math.min(Math.max(pourcent, 0), 20);
  const signification = Math.round(Math.abs(valeur) * p / 100);
  const ratioExecution = risque === "FAIBLE" ? 0.75 : risque === "MOYEN" ? 0.65 : 0.5;
  return {
    signification,
    seuilPlanification: Math.round(signification * ratioExecution),
    anomaliesInsignifiantes: Math.round(signification * 0.05),
    ratioExecution,
    horsFourchette: p < b.min || p > b.max,
    fourchette: `${b.min} % à ${b.max} %`,
  };
}

/** Générateur pseudo-aléatoire reproductible (la graine est documentée dans le dossier). */
function aleatoire(graine: number) {
  let t = graine >>> 0;
  return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}

/** Facteurs de confiance (aucune erreur attendue) pour l'échantillonnage en unités monétaires. */
export const FACTEURS_CONFIANCE = { 80: 1.61, 90: 2.31, 95: 3.0 } as const;

/**
 * Échantillonnage en unités monétaires (MUS) : intervalle = seuil de
 * planification / facteur de confiance ; tirage systématique à départ
 * aléatoire. Les éléments supérieurs à l'intervalle sont tous sélectionnés.
 */
export function echantillonUnitesMonetaires(population: { id: string; montant: number }[], seuilPlanification: number, confiance: keyof typeof FACTEURS_CONFIANCE, graine: number) {
  const elements = population.filter((e) => Number.isFinite(e.montant) && Math.abs(e.montant) > 0).map((e) => ({ ...e, valeur: Math.abs(e.montant) }));
  const total = elements.reduce((s, e) => s + e.valeur, 0);
  if (!elements.length || seuilPlanification <= 0) return { intervalle: 0, depart: 0, total, selection: [] as { id: string; montant: number; motif: string }[] };
  const intervalle = Math.max(1, Math.round(seuilPlanification / FACTEURS_CONFIANCE[confiance]));
  const depart = Math.floor(aleatoire(graine)() * intervalle) + 1;
  const selection: { id: string; montant: number; motif: string }[] = [];
  let cumul = 0; let prochain = depart;
  for (const e of elements) {
    const debut = cumul; cumul += e.valeur;
    if (e.valeur >= intervalle) { selection.push({ id: e.id, montant: e.montant, motif: "Élément clé (≥ intervalle)" }); while (prochain <= cumul) prochain += intervalle; continue; }
    if (prochain > debut && prochain <= cumul) { selection.push({ id: e.id, montant: e.montant, motif: `Unité monétaire n° ${prochain.toLocaleString("fr-FR")}` }); while (prochain <= cumul) prochain += intervalle; }
  }
  return { intervalle, depart, total, selection };
}

/** Tirage aléatoire simple de n éléments, reproductible. */
export function echantillonAleatoire<T>(population: T[], n: number, graine: number): T[] {
  const r = aleatoire(graine); const copie = [...population];
  for (let i = copie.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [copie[i], copie[j]] = [copie[j], copie[i]]; }
  return copie.slice(0, Math.max(0, Math.min(n, copie.length)));
}
