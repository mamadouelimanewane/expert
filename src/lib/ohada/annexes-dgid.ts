// Annexes Sen-ETAFI (article 31 du CGI) : liste des clients avec leur chiffre d'affaires, liste des sous-traitants.
// Montants hors taxes rattachés à un tiers par l'écriture qui porte à la fois le tiers et le produit (ou la charge).
import type { Remplissage } from "@/lib/xlsx/remplir-modele";

export type LigneTiers = { ecritureId: string; compte: string; debit: number; credit: number; tiersId: string | null };
export type Tiers = { id: string; nom: string; ninea: string | null };

/** Montant par tiers : comptes visés (sens crédit pour les ventes, débit pour les charges) des écritures où figure le tiers. */
export function montantsParTiers(lignes: LigneTiers[], comptes: string[], sens: "C" | "D", collectifs: string[]) {
  const parEcriture = new Map<string, LigneTiers[]>();
  for (const l of lignes) { const t = parEcriture.get(l.ecritureId); if (t) t.push(l); else parEcriture.set(l.ecritureId, [l]); }
  const res = new Map<string, number>();
  for (const ls of parEcriture.values()) {
    const tiers = [...new Set(ls.filter((l) => l.tiersId && collectifs.some((p) => l.compte.startsWith(p))).map((l) => l.tiersId!))];
    if (tiers.length !== 1) continue; // écriture sans tiers ou multi-tiers : non attribuable sans risque d'erreur
    const m = ls.filter((l) => comptes.some((p) => l.compte.startsWith(p))).reduce((s, l) => s + (sens === "C" ? l.credit - l.debit : l.debit - l.credit), 0);
    if (m) res.set(tiers[0], (res.get(tiers[0]) ?? 0) + m);
  }
  return res;
}

/** Liste des clients (modèle DGID : ligne d'en-tête 4, données à partir de la ligne 5). */
export function remplissageListeClients(lignes: LigneTiers[], tiers: Tiers[]): { remplissage: Remplissage; nombre: number; nonAttribue: number } {
  const ca = montantsParTiers(lignes, ["70"], "C", ["41"]);
  const total = lignes.filter((l) => l.compte.startsWith("70")).reduce((s, l) => s + l.credit - l.debit, 0);
  const t = new Map(tiers.map((x) => [x.id, x]));
  const liste = [...ca].filter(([, m]) => Math.round(m) !== 0).sort((a, b) => b[1] - a[1]);
  const cellules: Record<string, string | number | null> = {};
  liste.forEach(([id, m], i) => { const r = 5 + i; const x = t.get(id); cellules[`A${r}`] = x?.ninea || null; cellules[`B${r}`] = x?.nom ?? id; cellules[`D${r}`] = Math.round(m); });
  return { remplissage: { feuille: "Feuil1", cellules }, nombre: liste.length, nonAttribue: Math.round(total - [...ca.values()].reduce((s, m) => s + m, 0)) };
}

/** Liste des sous-traitants : fournisseurs ayant facturé de la sous-traitance (comptes 621 et 637). */
export function remplissageListeSousTraitants(lignes: LigneTiers[], tiers: Tiers[]): { remplissage: Remplissage; nombre: number } {
  const st = montantsParTiers(lignes, ["621", "637"], "D", ["40"]);
  const t = new Map(tiers.map((x) => [x.id, x]));
  const liste = [...st].filter(([, m]) => Math.round(m) !== 0).sort((a, b) => b[1] - a[1]);
  const cellules: Record<string, string | number | null> = {};
  liste.forEach(([id], i) => { const r = 5 + i; const x = t.get(id); cellules[`A${r}`] = x?.ninea || null; cellules[`B${r}`] = x?.nom ?? id; });
  return { remplissage: { feuille: "Feuil1", cellules }, nombre: liste.length };
}
