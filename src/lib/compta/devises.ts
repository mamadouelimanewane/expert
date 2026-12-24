// Opérations en devises : contre-valeur en monnaie de tenue et écarts de conversion de clôture
// sur les créances et dettes non soldées (478 écart de conversion actif, 479 passif).
import type { Ligne } from "./journal";

const r2 = (n: number) => Math.round(n * 100) / 100;
export const contreValeur = (montantDevise: number, cours: number) => r2(montantDevise * cours);

export type LigneDevise = { id: string; compte: string; tiersId: string | null; debit: number; credit: number; devise: string; montantDevise: number };

/** Écarts de conversion au cours de clôture, par ligne ouverte de tiers en devise. */
export function ecartsDeConversion(lignes: LigneDevise[], coursCloture: Record<string, number>) {
  const res: (Ligne & { source: string })[] = [];
  let gains = 0, pertes = 0;
  for (const l of lignes) {
    const cours = coursCloture[l.devise];
    if (!cours || !/^4[0-7]/.test(l.compte)) continue;
    const signe = l.debit > 0 ? 1 : -1;
    const delta = r2(signe * l.montantDevise * cours - (l.debit - l.credit));
    if (!delta) continue;
    if (delta > 0) { res.push({ compte: l.compte, tiersId: l.tiersId, libelle: `Écart de conversion ${l.devise}`, debit: delta, credit: 0, source: l.id }, { compte: "479000", libelle: `Écart de conversion passif ${l.devise}`, debit: 0, credit: delta, source: l.id }); gains += delta; }
    else { res.push({ compte: "478000", libelle: `Écart de conversion actif ${l.devise}`, debit: -delta, credit: 0, source: l.id }, { compte: l.compte, tiersId: l.tiersId, libelle: `Écart de conversion ${l.devise}`, debit: 0, credit: -delta, source: l.id }); pertes += -delta; }
  }
  return { lignes: res.map(({ source: _s, ...l }) => l), gainsLatents: r2(gains), pertesLatentes: r2(pertes) };
}
