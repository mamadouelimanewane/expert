// États propres aux projets de développement (SYCEBNL, chapitre 3, pages 398 à 400) :
// tableau emplois-ressources, tableau d'exécution budgétaire, tableau de réconciliation de trésorerie.
// Calculés sur les écritures rattachées au projet. Ressources = encaissements de trésorerie du projet, classés
// par contrepartie ; emplois = immobilisations et charges du projet.

import type { LigneBudget } from "./regles";

type E = { date: string; debitCompte: string; creditCompte: string; montant: number; rubrique?: string | null };
const T = ["50", "51", "52", "53", "54", "55", "56", "57", "58"];
const tres = (c: string) => T.some((p) => c.startsWith(p));
const com = (c: string, ...p: string[]) => p.some((x) => c.startsWith(x));
const arr = (n: number) => Math.round(n);
const an = (e: E) => Number(e.date.slice(0, 4));

export const RESSOURCES = [
  { ref: "FA", libelle: "Fonds reçus des bailleurs de fonds" },
  { ref: "FC", libelle: "Fonds de contrepartie de l'État" },
  { ref: "FD", libelle: "Autres fonds reçus" },
];
export const EMPLOIS_IMMO = [
  { ref: "FE", libelle: "Immobilisations incorporelles", comptes: ["20", "21"] },
  { ref: "FF", libelle: "Terrains", comptes: ["22"] },
  { ref: "FG", libelle: "Bâtiments", comptes: ["231", "232", "233"] },
  { ref: "FH", libelle: "Aménagements, agencements et installations", comptes: ["234", "235", "238"] },
  { ref: "FI", libelle: "Matériel, mobilier et actifs biologiques", comptes: ["24"], exclus: ["245"] },
  { ref: "FJ", libelle: "Matériel de transport", comptes: ["245"] },
  { ref: "FK", libelle: "Avances et acomptes versés sur immobilisations", comptes: ["25"] },
  { ref: "FL", libelle: "Immobilisations financières", comptes: ["26", "27"] },
];
export const EMPLOIS_CHARGES = [
  { ref: "FM", libelle: "Achats de biens et services", comptes: ["60"] },
  { ref: "FN", libelle: "Transports", comptes: ["61"] },
  { ref: "FO", libelle: "Services extérieurs", comptes: ["62", "63"] },
  { ref: "FP", libelle: "Impôts et taxes", comptes: ["64"] },
  { ref: "FQ", libelle: "Autres charges", comptes: ["65"] },
  { ref: "FR", libelle: "Charges de personnel", comptes: ["66"] },
  { ref: "FS", libelle: "Charges financières", comptes: ["67"] },
  { ref: "FT", libelle: "Avances sur charges à justifier", comptes: ["47"] },
];

/** Source d'un encaissement du projet selon sa contrepartie. */
export function sourceRessource(contrepartie: string): "FA" | "FC" | "FD" | "INTERETS" {
  if (com(contrepartie, "163")) return "FC";
  if (com(contrepartie, "77")) return "INTERETS";
  if (com(contrepartie, "16", "71", "4")) return "FA";
  return "FD";
}

type Cumul = Record<string, number>;
function cumuler(ecritures: E[], filtre: (e: E) => boolean): Cumul {
  const c: Cumul = {};
  const add = (k: string, v: number) => { c[k] = (c[k] ?? 0) + v; };
  for (const e of ecritures.filter(filtre)) {
    const td = tres(e.debitCompte), tc = tres(e.creditCompte);
    if (td && !tc) { const s = sourceRessource(e.creditCompte); add(s === "INTERETS" ? "FD" : s, e.montant); if (s === "INTERETS") add("INTERETS", e.montant); }
    for (const l of [...EMPLOIS_IMMO, ...EMPLOIS_CHARGES] as { ref: string; comptes: string[]; exclus?: string[] }[]) {
      if (com(e.debitCompte, ...l.comptes) && !(l.exclus ?? []).some((x) => e.debitCompte.startsWith(x))) add(l.ref, e.montant);
      if (com(e.creditCompte, ...l.comptes) && !(l.exclus ?? []).some((x) => e.creditCompte.startsWith(x)) && !l.ref.startsWith("FT")) add(l.ref, -e.montant);
    }
    if (com(e.creditCompte, "47") && !tres(e.debitCompte)) add("FT", -e.montant); // justification d'une avance
  }
  return c;
}

/** Tableau emplois-ressources : cumul à l'ouverture, mouvements de l'exercice, cumul à la clôture. */
export function tableauEmploisRessources(ecritures: E[], annee: number, soldeCompteProjet?: { debut: number; fin: number } | null) {
  const debut = cumuler(ecritures, (e) => an(e) < annee);
  const exo = cumuler(ecritures, (e) => an(e) === annee);
  const L = (ref: string, libelle: string) => { const o = arr(debut[ref] ?? 0), m = arr(exo[ref] ?? 0); return { ref, libelle, ouverture: o, exercice: m, cloture: o + m, total: false }; };
  const S = (ref: string, libelle: string, refs: string[]) => { const x = refs.map((r) => L(r, "")); const t = (k: "ouverture" | "exercice" | "cloture") => x.reduce((s, l) => s + l[k], 0); return { ref, libelle, ouverture: t("ouverture"), exercice: t("exercice"), cloture: t("cloture"), total: true }; };
  const ressources = RESSOURCES.map((r) => L(r.ref, r.libelle));
  const I = S("I", "I. TOTAL DES RESSOURCES", RESSOURCES.map((r) => r.ref));
  const immo = EMPLOIS_IMMO.map((r) => L(r.ref, r.libelle));
  const A = S("A", "A. TOTAL DES IMMOBILISATIONS", EMPLOIS_IMMO.map((r) => r.ref));
  const charges = EMPLOIS_CHARGES.map((r) => L(r.ref, r.libelle));
  const B = S("B", "B. TOTAL DES CHARGES DE FONCTIONNEMENT", EMPLOIS_CHARGES.map((r) => r.ref));
  const II = { ref: "II", libelle: "II. EMPLOIS (A + B)", ouverture: A.ouverture + B.ouverture, exercice: A.exercice + B.exercice, cloture: A.cloture + B.cloture, total: true };
  const III = { ref: "III", libelle: "III. EXCÉDENT OU DÉFICIT DES FONDS REÇUS SUR LES EMPLOIS (I − II)", ouverture: I.ouverture - II.ouverture, exercice: I.exercice - II.exercice, cloture: I.cloture - II.cloture, total: true };
  // Fonds disponibles : solde du compte bancaire du projet s'il est renseigné, sinon cumul des ressources moins les emplois.
  const dispoDebut = soldeCompteProjet ? arr(soldeCompteProjet.debut) : III.ouverture;
  const dispoFin = soldeCompteProjet ? arr(soldeCompteProjet.fin) : III.cloture;
  const V = dispoDebut + III.exercice;
  return {
    lignes: [...ressources, I, ...immo, A, ...charges, B, II, III],
    fondsDebut: dispoDebut, encaisseNette: V, fondsFin: dispoFin, ecartControle: V - dispoFin,
    controleSur: soldeCompteProjet ? "COMPTE_PROJET" : "CUMUL",
    interets: arr(exo.INTERETS ?? 0),
  };
}

/** Tableau d'exécution budgétaire par rubrique : budget, décaissements, engagements, réalisation, crédit disponible. */
export function executionBudgetaire(lignes: (LigneBudget & { engage?: number })[], ecritures: E[], annee: number) {
  const dep = (e: E) => /^[26]/.test(e.debitCompte);
  const par = (filtre: (e: E) => boolean) => { const m = new Map<string, number>(); for (const e of ecritures.filter((x) => dep(x) && filtre(x))) { const r = e.rubrique || "—"; m.set(r, (m.get(r) ?? 0) + e.montant); } return m; };
  const anterieur = par((e) => an(e) < annee), exo = par((e) => an(e) === annee);
  const rows = lignes.map((l) => {
    const decaissement = arr(exo.get(l.rubrique) ?? 0), engagement = arr(l.engage ?? 0), cumulAnterieur = arr(anterieur.get(l.rubrique) ?? 0);
    const realisation = cumulAnterieur + decaissement + engagement;
    return { code: l.rubrique, libelle: l.libelle, budget: arr(l.montant), cumulAnterieur, decaissement, engagement, realisation, disponible: arr(l.montant) - realisation, taux: l.montant ? Math.round((realisation / l.montant) * 1000) / 10 : 0 };
  });
  const hors = [...exo.entries()].filter(([r]) => !lignes.some((l) => l.rubrique === r)).map(([r, v]) => ({ code: r, libelle: "Dépenses hors budget", budget: 0, cumulAnterieur: arr(anterieur.get(r) ?? 0), decaissement: arr(v), engagement: 0, realisation: arr(v + (anterieur.get(r) ?? 0)), disponible: -arr(v + (anterieur.get(r) ?? 0)), taux: 0 }));
  const all = [...rows, ...hors];
  const t = (k: "budget" | "cumulAnterieur" | "decaissement" | "engagement" | "realisation" | "disponible") => all.reduce((s, l) => s + l[k], 0);
  const total = { budget: t("budget"), cumulAnterieur: t("cumulAnterieur"), decaissement: t("decaissement"), engagement: t("engagement"), realisation: t("realisation"), disponible: t("disponible") };
  return { lignes: all, total: { ...total, taux: total.budget ? Math.round((total.realisation / total.budget) * 1000) / 10 : 0 } };
}

/** Réconciliation de trésorerie du projet : A + B + C + D − E − F = G ; G − H. */
export function reconciliationTresorerie(ter: ReturnType<typeof tableauEmploisRessources>, virementsOperationnels: number, paiementsEnInstance: number) {
  const exo = (ref: string) => ter.lignes.find((l) => l.ref === ref)?.exercice ?? 0;
  const A = ter.fondsDebut, B = exo("FA"), C = ter.interets, D = exo("FC") + exo("FD") - C, E = arr(virementsOperationnels), F = exo("II");
  const G = A + B + C + D - E - F, H = arr(paiementsEnInstance);
  return [
    { ref: "A", libelle: "Trésorerie en début d'exercice", montant: A },
    { ref: "B", libelle: "Fonds reçus des bailleurs au cours de l'exercice", montant: B },
    { ref: "C", libelle: "Intérêts reçus au cours de l'exercice", montant: C },
    { ref: "D", libelle: "Autres fonds reçus au cours de l'exercice", montant: D },
    { ref: "E", libelle: "Virements sur comptes opérationnels", montant: E },
    { ref: "F", libelle: "Dépenses de l'exercice", montant: F },
    { ref: "G", libelle: "Trésorerie en fin d'exercice (A + B + C + D − E − F)", montant: G },
    { ref: "H", libelle: "Paiements en instance", montant: H },
    { ref: "", libelle: "Trésorerie nette des paiements en instance (G − H)", montant: G - H },
  ];
}
