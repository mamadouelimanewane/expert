// Charges et produits constatés d'avance : part d'une charge ou d'un produit qui concerne l'exercice suivant,
// calculée au prorata des jours de la période couverte (assurance, loyer, abonnement…).
import type { Ligne } from "./journal";

const JOUR = 86_400_000;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Part de la période couverte située après la clôture, au prorata des jours (bornes incluses). */
export function partApresCloture(montant: number, debut: Date, fin: Date, cloture: Date): number {
  const total = Math.round((fin.getTime() - debut.getTime()) / JOUR) + 1;
  if (total <= 0) return 0;
  const apres = Math.max(0, Math.min(total, Math.round((fin.getTime() - Math.max(cloture.getTime(), debut.getTime() - JOUR)) / JOUR)));
  return r2((montant * apres) / total);
}

export type ElementCutOff = { ligneId: string; compte: string; libelle: string; montant: number; debut: Date; fin: Date };
/** Écriture d'inventaire : D 476 / C 6x pour une charge, D 7x / C 477 pour un produit. */
export function lignesCutOff(elements: ElementCutOff[], cloture: Date, comptes: { chargesAvance: string; produitsAvance: string }) {
  const detail = elements.map((e) => ({ ...e, part: partApresCloture(Math.abs(e.montant), e.debut, e.fin, cloture), charge: e.compte.startsWith("6") })).filter((e) => e.part > 0);
  const lignes: Ligne[] = [];
  for (const e of detail) {
    if (e.charge) lignes.push({ compte: comptes.chargesAvance, libelle: `CCA ${e.libelle}`.slice(0, 200), debit: e.part, credit: 0 }, { compte: e.compte, libelle: `CCA ${e.libelle}`.slice(0, 200), debit: 0, credit: e.part });
    else lignes.push({ compte: e.compte, libelle: `PCA ${e.libelle}`.slice(0, 200), debit: e.part, credit: 0 }, { compte: comptes.produitsAvance, libelle: `PCA ${e.libelle}`.slice(0, 200), debit: 0, credit: e.part });
  }
  return { detail, lignes };
}
