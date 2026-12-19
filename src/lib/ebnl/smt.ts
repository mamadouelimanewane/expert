// Système minimal de trésorerie du SYCEBNL (chapitre 4, pages 433 à 438) : journal unique de trésorerie (note 4),
// inventaire de fin d'exercice (notes 1 à 3 et 5), compte de résultat (KA à KZC) et bilan (GA à HZ) simplifiés.
// Le journal est tiré des mouvements des comptes de caisse (57) et de banque (52) ; l'inventaire est saisi.

import { estANouveau } from "./tft";

type E = { date: string; libelle?: string | null; debitCompte: string; creditCompte: string; montant: number };
export type Immo = { designation: string; montant: number; dateAcquisition: string; dureeAns: number; dateSortie?: string | null; prixCession?: number | null };
export type Stock = { reference?: string; designation: string; quantite: number; prixUnitaire: number };
export type Tiers = { nom: string; montant: number };
export type Dotation = { nom: string; nationalite?: string; nature: "NON_CONSOMPTIBLE" | "DROIT_ENTREE" | "CONSOMPTIBLE"; montant: number; droitEntree?: boolean };
export type Inventaire = { immobilisations: Immo[]; stocks: Stock[]; creances: Tiers[]; dettes: Tiers[]; dotations: Dotation[] };
export const INVENTAIRE_VIDE: Inventaire = { immobilisations: [], stocks: [], creances: [], dettes: [], dotations: [] };

const caisse = (c: string) => c.startsWith("57");
const banque = (c: string) => c.startsWith("52") || c.startsWith("53") || c.startsWith("55");
const treso = (c: string) => caisse(c) || banque(c) || c.startsWith("58");
const com = (c: string, ...p: string[]) => p.some((x) => c.startsWith(x));
const arr = (n: number) => Math.round(n);

export const COLONNES_RECETTES = ["Cotisations", "Subventions", "Autres recettes"] as const;
export const COLONNES_DEPENSES = ["Matériel, mobilier et autres", "Achats de biens liés à l'activité", "Autres achats", "Transport", "Services extérieurs", "Salaires", "Autres dépenses"] as const;

export function colonneRecette(c: string) { return com(c, "701") ? "Cotisations" : com(c, "71", "88", "14") ? "Subventions" : "Autres recettes"; }
export function colonneDepense(c: string) {
  if (com(c, "2")) return "Matériel, mobilier et autres";
  if (com(c, "601", "602", "603")) return "Achats de biens liés à l'activité";
  if (com(c, "60")) return "Autres achats";
  if (com(c, "61")) return "Transport";
  if (com(c, "62", "63")) return "Services extérieurs";
  if (com(c, "66", "42")) return "Salaires";
  return "Autres dépenses";
}

/** Note 4 : journal unique de trésorerie de l'exercice, avec report à nouveau et solde à reporter. */
export function journalUnique(ecritures: E[], annee: number) {
  const debut = `${annee}-01-01`, fin = `${annee + 1}-01-01`;
  let report = 0, caisseFin = 0;
  const lignes: { date: string; libelle: string; recette: number; depense: number; colonne: string; contrepartie: string; caisse: boolean; solde: number }[] = [];
  // Les à-nouveaux de l'exercice, s'il y en a, remplacent le cumul des exercices antérieurs (jamais les deux).
  const avecANouveaux = ecritures.some((e) => e.date.slice(0, 10) >= debut && e.date.slice(0, 10) < fin && estANouveau(e.libelle) && (treso(e.debitCompte) || treso(e.creditCompte)));
  const mvts = ecritures.filter((e) => e.date.slice(0, 10) < fin && !(avecANouveaux && e.date.slice(0, 10) < debut)).sort((a, b) => a.date.localeCompare(b.date));
  for (const e of mvts) {
    // Solde de caisse : tous les mouvements des comptes 57, virements avec la banque compris.
    caisseFin += (caisse(e.debitCompte) ? e.montant : 0) - (caisse(e.creditCompte) ? e.montant : 0);
    const td = treso(e.debitCompte), tc = treso(e.creditCompte);
    if (td === tc) continue; // virement caisse ↔ banque ou écriture sans trésorerie
    const effet = td ? e.montant : -e.montant;
    const compteT = td ? e.debitCompte : e.creditCompte;
    if (e.date.slice(0, 10) < debut || estANouveau(e.libelle)) { report += effet; continue; }
    const contrepartie = td ? e.creditCompte : e.debitCompte;
    lignes.push({ date: e.date.slice(0, 10), libelle: e.libelle ?? "", recette: td ? e.montant : 0, depense: tc ? e.montant : 0, colonne: td ? colonneRecette(contrepartie) : colonneDepense(contrepartie), contrepartie, caisse: caisse(compteT), solde: 0 });
  }
  let s = report;
  for (const l of lignes) { s += l.recette - l.depense; l.solde = arr(s); }
  const totaux: Record<string, number> = Object.fromEntries([...COLONNES_RECETTES, ...COLONNES_DEPENSES].map((c) => [c, 0]));
  for (const l of lignes) totaux[l.colonne] += l.recette || l.depense;
  const recettes = arr(lignes.reduce((t, l) => t + l.recette, 0)), depenses = arr(lignes.reduce((t, l) => t + l.depense, 0));
  return { report: arr(report), lignes, totaux: Object.fromEntries(Object.entries(totaux).map(([k, v]) => [k, arr(v)])), recettes, depenses, soldeAReporter: arr(report + recettes - depenses), caisse: arr(caisseFin), banque: arr(report + recettes - depenses - caisseFin) };
}

/** Dotation aux amortissements de l'exercice et valeur nette au 31 décembre, en linéaire au prorata des mois d'utilisation. */
export function amortissement(i: Immo, annee: number) {
  const acq = new Date(i.dateAcquisition), sortie = i.dateSortie ? new Date(i.dateSortie) : null;
  const mois = (d: Date) => d.getUTCFullYear() * 12 + d.getUTCMonth();
  const annuel = i.dureeAns > 0 ? i.montant / i.dureeAns : 0;
  const debutUsage = mois(acq), finAnnee = annee * 12 + 12, finUsage = sortie ? Math.min(mois(sortie) + 1, finAnnee) : finAnnee;
  const moisAvant = Math.max(0, Math.min(annee * 12, finUsage) - debutUsage);
  const moisN = Math.max(0, finUsage - Math.max(debutUsage, annee * 12));
  const cumulAvant = Math.min(i.montant, (annuel * moisAvant) / 12);
  const dotation = Math.min(i.montant - cumulAvant, (annuel * moisN) / 12);
  const sortieAvantFin = !!sortie && sortie.getUTCFullYear() <= annee;
  return { dotation: arr(dotation), cumul: arr(cumulAvant + dotation), vnc: sortieAvantFin ? 0 : arr(i.montant - cumulAvant - dotation), sorti: sortieAvantFin };
}

const somme = (l: { montant: number }[]) => arr(l.reduce((t, x) => t + (Number(x.montant) || 0), 0));
const valeurStock = (l: Stock[]) => arr(l.reduce((t, s) => t + s.quantite * s.prixUnitaire, 0));

/** Compte de résultat SMT (KA à KZC). */
export function compteResultatSmt(j: ReturnType<typeof journalUnique>, inv: Inventaire, invN1: Inventaire, annee: number) {
  const recettes = j.lignes.filter((l) => l.recette);
  const depenses = j.lignes.filter((l) => l.depense);
  const KA = arr(recettes.filter((l) => com(l.contrepartie, "701", "702", "703", "704", "71", "75", "88", "14")).reduce((t, l) => t + l.recette, 0));
  const KB = j.recettes - KA;
  const dep = (...p: string[]) => arr(depenses.filter((l) => com(l.contrepartie, ...p)).reduce((t, l) => t + l.depense, 0));
  const JA = dep("60"), JB = dep("622"), JC = dep("66", "42"), JD = dep("64", "44"), JE = dep("67");
  const immo = dep("2");
  const JF = j.depenses - JA - JB - JC - JD - JE - immo;
  const A = KA + KB, B = JA + JB + JC + JD + JE + JF, C = A - B;
  const VA = valeurStock(inv.stocks) - valeurStock(invN1.stocks);
  const VB = somme(inv.creances) - somme(invN1.creances);
  const VC = somme(inv.dettes) - somme(invN1.dettes);
  const JG = inv.immobilisations.reduce((t, i) => t + amortissement(i, annee).dotation, 0);
  const resultat = C + VA + VB - VC - JG;
  return {
    lignes: [
      { ref: "KA", libelle: "Revenus encaissés", note: "4", montant: KA }, { ref: "KB", libelle: "Autres recettes sur activités", note: "4", montant: KB },
      { ref: "KX", libelle: "TOTAL DES REVENUS ENCAISSÉS (A)", montant: A, total: true },
      { ref: "JA", libelle: "Dépenses sur achats", note: "4", montant: JA }, { ref: "JB", libelle: "Dépenses sur loyers", note: "4", montant: JB },
      { ref: "JC", libelle: "Dépenses sur salaires", note: "4", montant: JC }, { ref: "JD", libelle: "Dépenses sur impôts et taxes", note: "4", montant: JD },
      { ref: "JE", libelle: "Charges d'intérêts", note: "4", montant: JE }, { ref: "JF", libelle: "Autres dépenses sur activités", note: "4", montant: JF },
      { ref: "JX", libelle: "TOTAL DÉPENSES SUR CHARGES (B)", montant: B, total: true },
      { ref: "KZ", libelle: "SOLDE : excédent (+) ou insuffisance (−) de recettes (C = A − B)", montant: C, total: true },
      { ref: "VA", libelle: "+ Variation des stocks sur les achats [N − (N−1)]", montant: VA }, { ref: "VB", libelle: "+ Variation des créances [N − (N−1)]", montant: VB },
      { ref: "VC", libelle: "− Variation des dettes d'exploitation [N − (N−1)]", montant: -VC }, { ref: "JG", libelle: "− Dotations aux amortissements", montant: -arr(JG) },
      { ref: "KZC", libelle: "RÉSULTAT NET DE L'EXERCICE", montant: arr(resultat), total: true },
    ],
    resultat: arr(resultat), acquisitionsPayees: immo,
  };
}

/** Bilan SMT (GA à HZ). « Autres fonds propres » = actif − dotations − résultat − dettes (fonds propres antérieurs). */
export function bilanSmt(j: ReturnType<typeof journalUnique>, inv: Inventaire, resultat: number, annee: number) {
  const GA = arr(inv.immobilisations.reduce((t, i) => t + amortissement(i, annee).vnc, 0));
  const GB = valeurStock(inv.stocks), GC = somme(inv.creances), GD = j.caisse, GE = j.banque;
  const GZ = GA + GB + GC + GD + GE;
  const HA = somme(inv.dotations), HB = resultat, HD = somme(inv.dettes);
  const HC = GZ - HA - HB - HD;
  return {
    actif: [{ ref: "GA", libelle: "Immobilisations", note: "1", montant: GA }, { ref: "GB", libelle: "Stocks", note: "2", montant: GB }, { ref: "GC", libelle: "Adhérents, clients-usagers et autres débiteurs", note: "3", montant: GC }, { ref: "GD", libelle: "Caisse", note: "4", montant: GD }, { ref: "GE", libelle: "Banque (en + ou en −)", note: "4", montant: GE }, { ref: "GZ", libelle: "TOTAL ACTIF", montant: GZ, total: true }],
    passif: [{ ref: "HA", libelle: "Dotations", note: "5", montant: HA }, { ref: "HB", libelle: "Résultat net de l'exercice (en + ou en −)", montant: HB }, { ref: "HC", libelle: "Autres fonds propres", montant: HC }, { ref: "HD", libelle: "Fournisseurs et autres créditeurs", note: "3", montant: HD }, { ref: "HZ", libelle: "TOTAL PASSIF", montant: GZ, total: true }],
    autresFondsPropresNegatifs: HC < 0,
  };
}
