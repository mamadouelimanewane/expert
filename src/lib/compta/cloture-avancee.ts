// ─────────────────────────────────────────────────────────────────────────────
// Clôture approfondie — moteur pur : acomptes d'impôt, provisions pour risques
// et charges, engagements hors bilan, opérations sur immobilisations
// (composants, réévaluation, dépréciation, rapprochement), balance âgée et
// seuil de signification.
//
// Comptes et échéances proposés par défaut : valeurs courantes du SYSCOHADA
// révisé et des législations de la zone, modifiables dossier par dossier et à
// valider par l'expert-comptable signataire.
// ─────────────────────────────────────────────────────────────────────────────

import type { Ligne } from "./journal";

const r2 = (n: number) => Math.round(n * 100) / 100;
const JOUR = 86_400_000;

// ── Acomptes d'impôt sur les bénéfices ───────────────────────────────────────

export type Echeance = { moisApresCloture: number; jour: number; fraction: number };

/**
 * Échéancier type des acomptes (fraction de l'impôt de référence, date exprimée en mois après la clôture).
 * Valeurs indicatives, à confirmer pour chaque pays et à ajuster dans les paramètres fiscaux du dossier.
 */
export const ECHEANCES_ACOMPTES_DEFAUT: Record<string, Echeance[]> = {
  SN: [{ moisApresCloture: 2, jour: 15, fraction: 1 / 3 }, { moisApresCloture: 4, jour: 15, fraction: 1 / 3 }],
  CI: [{ moisApresCloture: 4, jour: 20, fraction: 1 / 3 }, { moisApresCloture: 6, jour: 20, fraction: 1 / 3 }, { moisApresCloture: 9, jour: 20, fraction: 1 / 3 }],
  AUTRE: [{ moisApresCloture: 3, jour: 15, fraction: 1 / 3 }, { moisApresCloture: 6, jour: 15, fraction: 1 / 3 }, { moisApresCloture: 9, jour: 15, fraction: 1 / 3 }],
};

/** Acomptes versés pendant l'exercice : débits du compte d'impôt sur les bénéfices hors à-nouveaux et hors écriture d'impôt de clôture. */
export function acomptesVerses(lignes: { compte: string; debit: number; credit: number; an?: boolean; impotCloture?: boolean }[], compteEtat = "441") {
  return r2(lignes.filter((l) => l.compte.startsWith(compteEtat) && !l.an && !l.impotCloture).reduce((s, l) => s + l.debit, 0));
}

export function situationImpot(p: { impotDu: number; acomptes: number; impotReference: number; fin: Date; echeances: Echeance[] }) {
  const solde = r2(p.impotDu - p.acomptes);
  const echeancier = p.echeances.map((e, i) => {
    const d = new Date(Date.UTC(p.fin.getUTCFullYear(), p.fin.getUTCMonth() + e.moisApresCloture, e.jour));
    return { rang: i + 1, date: d.toISOString().slice(0, 10), montant: r2(p.impotReference * e.fraction) };
  });
  return { impotDu: r2(p.impotDu), acomptes: r2(p.acomptes), solde, aPayer: Math.max(0, solde), credit: Math.max(0, -solde), echeancier };
}

// ── Provisions pour risques et charges ───────────────────────────────────────

export type NatureProvision = "LITIGE" | "GARANTIE" | "PERTE_CHANGE" | "IMPOT" | "RESTRUCTURATION" | "AMENDE" | "AUTRE";
export type TypeCharge = "EXPLOITATION" | "FINANCIERE" | "HAO";

export const COMPTE_PROVISION: Record<NatureProvision, string> = { LITIGE: "191000", GARANTIE: "192000", PERTE_CHANGE: "194000", IMPOT: "195000", RESTRUCTURATION: "197000", AMENDE: "198000", AUTRE: "198000" };
export const LIBELLE_NATURE: Record<NatureProvision, string> = { LITIGE: "Litige", GARANTIE: "Garantie donnée aux clients", PERTE_CHANGE: "Perte de change", IMPOT: "Impôt (redressement probable)", RESTRUCTURATION: "Restructuration", AMENDE: "Amende ou pénalité", AUTRE: "Autre risque ou charge" };
const DOTATION: Record<TypeCharge, string> = { EXPLOITATION: "691000", FINANCIERE: "697000", HAO: "851000" };
const REPRISE: Record<TypeCharge, string> = { EXPLOITATION: "791000", FINANCIERE: "797000", HAO: "861000" };

/** Écriture d'ajustement d'une provision à son estimation de clôture : dotation si l'estimation augmente, reprise si elle baisse. */
export function ajustementProvision(p: { libelle: string; compte: string; typeCharge: TypeCharge; estimation: number; dejaComptabilise: number }): { montant: number; sens: "DOTATION" | "REPRISE" | "AUCUN"; lignes: Ligne[] } {
  const ecart = r2(p.estimation - p.dejaComptabilise);
  if (Math.abs(ecart) < 0.005) return { montant: 0, sens: "AUCUN", lignes: [] };
  const lib = p.libelle.slice(0, 80);
  if (ecart > 0) return { montant: ecart, sens: "DOTATION", lignes: [{ compte: DOTATION[p.typeCharge], libelle: `Dotation provision : ${lib}`, debit: ecart, credit: 0 }, { compte: p.compte, libelle: `Dotation provision : ${lib}`, debit: 0, credit: ecart }] };
  return { montant: -ecart, sens: "REPRISE", lignes: [{ compte: p.compte, libelle: `Reprise provision : ${lib}`, debit: -ecart, credit: 0 }, { compte: REPRISE[p.typeCharge], libelle: `Reprise provision : ${lib}`, debit: 0, credit: -ecart }] };
}

// ── Engagements hors bilan ───────────────────────────────────────────────────

export type NatureEngagement = "CAUTION" | "AVAL" | "HYPOTHEQUE" | "NANTISSEMENT" | "GAGE" | "CREDIT_BAIL" | "EFFETS_ESCOMPTES" | "AUTRE";
export const LIBELLE_ENGAGEMENT: Record<NatureEngagement, string> = { CAUTION: "Caution", AVAL: "Aval", HYPOTHEQUE: "Hypothèque", NANTISSEMENT: "Nantissement", GAGE: "Gage", CREDIT_BAIL: "Loyers de crédit-bail restant à payer", EFFETS_ESCOMPTES: "Effets escomptés non échus", AUTRE: "Autre engagement" };
export const SURETES_REELLES: NatureEngagement[] = ["HYPOTHEQUE", "NANTISSEMENT", "GAGE"];

export type Engagement = { sens: "DONNE" | "RECU"; nature: NatureEngagement; beneficiaire: string; montant: number; echeance: Date | null; actif: boolean };

/** Synthèse pour l'annexe : engagements donnés et reçus par nature, et dettes garanties par des sûretés réelles (note 1). */
export function syntheseEngagements(liste: Engagement[], fin: Date) {
  const actifs = liste.filter((e) => e.actif && (!e.echeance || e.echeance >= fin));
  const grouper = (sens: "DONNE" | "RECU") => Object.entries(actifs.filter((e) => e.sens === sens).reduce<Record<string, number>>((acc, e) => { acc[e.nature] = r2((acc[e.nature] ?? 0) + e.montant); return acc; }, {})).map(([nature, montant]) => ({ nature, libelle: LIBELLE_ENGAGEMENT[nature as NatureEngagement], montant }));
  const suretes = actifs.filter((e) => e.sens === "DONNE" && SURETES_REELLES.includes(e.nature)).map((e) => ({ libelle: `${LIBELLE_ENGAGEMENT[e.nature]} au profit de ${e.beneficiaire}`, montant: e.montant }));
  return { donnes: grouper("DONNE"), recus: grouper("RECU"), suretes, totalDonnes: r2(actifs.filter((e) => e.sens === "DONNE").reduce((s, e) => s + e.montant, 0)), totalRecus: r2(actifs.filter((e) => e.sens === "RECU").reduce((s, e) => s + e.montant, 0)) };
}

// ── Immobilisations : réévaluation, dépréciation, composants, rapprochement ──

/** Compte de dépréciation associé à un compte d'immobilisation : 2Xyyyy → 29X000. */
export const compteDepreciationImmo = (compteImmo: string) => `29${compteImmo.charAt(1)}000`;

/** Réévaluation : l'actif est porté à sa valeur actuelle, l'écart est inscrit en capitaux propres (106). */
export function ecritureReevaluation(compteImmo: string, ecart: number, libelle: string): Ligne[] {
  const m = r2(ecart);
  if (m <= 0) return [];
  return [{ compte: compteImmo, libelle: `Réévaluation ${libelle}`.slice(0, 120), debit: m, credit: 0 }, { compte: "106000", libelle: `Écart de réévaluation ${libelle}`.slice(0, 120), debit: 0, credit: m }];
}

/** Dépréciation (ou reprise) d'une immobilisation à la suite d'un test : valeur actuelle comparée à la valeur nette comptable. */
export function ajustementDepreciationImmo(p: { compteImmo: string; libelle: string; vnc: number; valeurActuelle: number; depreciationExistante: number }) {
  const cible = r2(Math.max(0, p.vnc - p.valeurActuelle));
  const ecart = r2(cible - p.depreciationExistante);
  const c29 = compteDepreciationImmo(p.compteImmo);
  if (Math.abs(ecart) < 0.005) return { cible, ecart: 0, lignes: [] as Ligne[] };
  const lib = p.libelle.slice(0, 80);
  return {
    cible, ecart,
    lignes: (ecart > 0
      ? [{ compte: "691400", libelle: `Dépréciation ${lib}`, debit: ecart, credit: 0 }, { compte: c29, libelle: `Dépréciation ${lib}`, debit: 0, credit: ecart }]
      : [{ compte: c29, libelle: `Reprise de dépréciation ${lib}`, debit: -ecart, credit: 0 }, { compte: "791400", libelle: `Reprise de dépréciation ${lib}`, debit: 0, credit: -ecart }]) as Ligne[],
  };
}

/**
 * Décomposition d'une immobilisation en composants : la somme des composants ne peut dépasser la valeur
 * de l'immobilisation, et chaque composant a sa propre durée d'utilité.
 */
export function controlerComposants(valeur: number, composants: { libelle: string; valeur: number; dureeAnnees: number }[]): string | null {
  if (!composants.length) return "Indiquez au moins un composant.";
  if (composants.some((c) => !c.libelle.trim() || c.valeur <= 0 || c.dureeAnnees < 1)) return "Chaque composant doit avoir un libellé, une valeur positive et une durée d'au moins un an.";
  const total = r2(composants.reduce((s, c) => s + c.valeur, 0));
  if (total >= valeur) return `Les composants (${total.toLocaleString("fr-FR")}) doivent laisser une structure : leur total doit rester inférieur à la valeur de l'immobilisation (${valeur.toLocaleString("fr-FR")}).`;
  return null;
}

/** Rapprochement du registre des immobilisations avec la balance, compte par compte (brut et amortissements). */
export function rapprochementRegistre(registre: { compte: string; brutFin: number; amortFin: number }[], balance: { compte: string; debit: number; credit: number }[]) {
  const soldeRacine = (racine: string, sens: "D" | "C") => r2(balance.filter((l) => l.compte.startsWith(racine)).reduce((s, l) => s + (sens === "D" ? l.debit - l.credit : l.credit - l.debit), 0));
  const racines = [...new Set([...registre.map((x) => x.compte.slice(0, 3)), ...balance.filter((l) => /^2[1-4]/.test(l.compte)).map((l) => l.compte.slice(0, 3))])].sort();
  return racines.map((racine) => {
    const reg = registre.filter((x) => x.compte.startsWith(racine));
    const brutRegistre = r2(reg.reduce((s, x) => s + x.brutFin, 0)), amortRegistre = r2(reg.reduce((s, x) => s + x.amortFin, 0));
    const brutCompta = soldeRacine(racine, "D"), amortCompta = soldeRacine(`28${racine.slice(1)}`, "C");
    return { racine, brutRegistre, brutCompta, ecartBrut: r2(brutCompta - brutRegistre), amortRegistre, amortCompta, ecartAmort: r2(amortCompta - amortRegistre) };
  });
}

// ── Balance âgée ─────────────────────────────────────────────────────────────

export const TRANCHES_AGEE = [{ jusqua: 30, libelle: "Non échu ou moins de 30 jours" }, { jusqua: 60, libelle: "31 à 60 jours" }, { jusqua: 90, libelle: "61 à 90 jours" }, { jusqua: 180, libelle: "91 à 180 jours" }, { jusqua: 365, libelle: "181 à 365 jours" }, { jusqua: Infinity, libelle: "Plus d'un an" }];

export type LigneTiers = { tiersId: string; compte: string; debit: number; credit: number; date: Date; echeance?: Date | null };

/**
 * Balance âgée : soldes non lettrés par tiers, répartis par ancienneté à la date d'arrêté. Les règlements
 * non lettrés sont imputés sur les créances les plus anciennes (méthode « premier entré, premier sorti »).
 */
export function balanceAgee(lignes: LigneTiers[], noms: Map<string, string>, arrete: Date, sens: "CLIENT" | "FOURNISSEUR") {
  const parTiers = new Map<string, LigneTiers[]>();
  for (const l of lignes) { const x = parTiers.get(l.tiersId) ?? []; x.push(l); parTiers.set(l.tiersId, x); }
  const resultat = [...parTiers.entries()].map(([tiersId, ls]) => {
    const montant = (l: LigneTiers) => (sens === "CLIENT" ? l.debit - l.credit : l.credit - l.debit);
    const factures = ls.filter((l) => montant(l) > 0).map((l) => ({ date: l.echeance ?? l.date, reste: montant(l) })).sort((a, b) => a.date.getTime() - b.date.getTime());
    let reglements = -ls.filter((l) => montant(l) < 0).reduce((s, l) => s + montant(l), 0);
    for (const f of factures) { const imp = Math.min(f.reste, reglements); f.reste -= imp; reglements -= imp; }
    const tranches = TRANCHES_AGEE.map(() => 0);
    for (const f of factures) {
      if (f.reste < 0.005) continue;
      const jours = Math.floor((arrete.getTime() - f.date.getTime()) / JOUR);
      const i = TRANCHES_AGEE.findIndex((t) => jours <= t.jusqua);
      tranches[i] += f.reste;
    }
    const total = r2(tranches.reduce((s, x) => s + x, 0) - reglements);
    return { tiersId, nom: noms.get(tiersId) ?? "Tiers", compte: ls[0].compte, tranches: tranches.map(r2), avoirNonImpute: r2(reglements), total };
  }).filter((x) => Math.abs(x.total) >= 0.5).sort((a, b) => b.tranches.slice(3).reduce((s, x) => s + x, 0) - a.tranches.slice(3).reduce((s, x) => s + x, 0) || b.total - a.total);
  const totaux = TRANCHES_AGEE.map((_, i) => r2(resultat.reduce((s, x) => s + x.tranches[i], 0)));
  return { lignes: resultat, totaux, total: r2(totaux.reduce((s, x) => s + x, 0)), colonnes: TRANCHES_AGEE.map((t) => t.libelle) };
}

// ── Seuil de signification ───────────────────────────────────────────────────

/**
 * Bases usuelles en audit pour fixer le seuil de signification (fourchettes de pratique professionnelle) :
 * 0,5 à 1 % du chiffre d'affaires, 5 à 10 % du résultat courant avant impôt, 1 à 2 % du total du bilan.
 * L'expert choisit ; le seuil des anomalies insignifiantes est usuellement fixé autour de 5 % du seuil.
 */
export function seuilsSuggeres(p: { chiffreAffaires: number; resultatAvantImpot: number; totalBilan: number }) {
  const bases = [
    { base: "Chiffre d'affaires", montant: r2(p.chiffreAffaires), bas: r2(p.chiffreAffaires * 0.005), haut: r2(p.chiffreAffaires * 0.01) },
    { base: "Résultat avant impôt", montant: r2(p.resultatAvantImpot), bas: r2(Math.abs(p.resultatAvantImpot) * 0.05), haut: r2(Math.abs(p.resultatAvantImpot) * 0.1) },
    { base: "Total du bilan", montant: r2(p.totalBilan), bas: r2(p.totalBilan * 0.01), haut: r2(p.totalBilan * 0.02) },
  ].filter((b) => b.montant !== 0);
  const valeurs = bases.map((b) => b.bas).filter((v) => v > 0);
  const propose = valeurs.length ? Math.round(Math.min(...valeurs)) : 0;
  return { bases, propose, insignifiant: Math.round(propose * 0.05) };
}

/** Classe un montant au regard des seuils : au-dessus du seuil, entre les deux (à examiner), insignifiant. */
export function significativite(montant: number, seuil: number, insignifiant: number): "SIGNIFICATIF" | "A_EXAMINER" | "INSIGNIFIANT" | "SANS_SEUIL" {
  if (!seuil) return "SANS_SEUIL";
  const m = Math.abs(montant);
  return m >= seuil ? "SIGNIFICATIF" : m >= insignifiant ? "A_EXAMINER" : "INSIGNIFIANT";
}
