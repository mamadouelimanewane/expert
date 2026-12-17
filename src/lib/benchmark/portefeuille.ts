// ─────────────────────────────────────────────────────────────────────────────
// Benchmark sectoriel du portefeuille : les dossiers du cabinet comparés entre
// eux, par secteur, sur des ratios calculés à partir de leurs écritures.
// Données réelles du cabinet uniquement, anonymisées dans la comparaison.
// ─────────────────────────────────────────────────────────────────────────────

export type Flux = { debitCompte: string; creditCompte: string; montant: number };
export type Ratios = { chiffreAffaires: number; tauxMargeBrute: number | null; poidsPersonnel: number | null; poidsChargesExternes: number | null; tauxResultat: number | null };
export const INDICATEURS: { cle: Exclude<keyof Ratios, "chiffreAffaires">; libelle: string; sens: "haut" | "bas" }[] = [
  { cle: "tauxMargeBrute", libelle: "Taux de marge brute", sens: "haut" },
  { cle: "poidsPersonnel", libelle: "Charges de personnel / CA", sens: "bas" },
  { cle: "poidsChargesExternes", libelle: "Charges externes / CA", sens: "bas" },
  { cle: "tauxResultat", libelle: "Résultat approché / CA", sens: "haut" },
];

const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);

export function ratiosDepuisFlux(flux: Flux[]): Ratios {
  let ca = 0, achats = 0, externes = 0, personnel = 0, produits = 0, charges = 0;
  for (const f of flux) {
    if (/^70/.test(f.creditCompte)) ca += f.montant;
    if (/^70/.test(f.debitCompte)) ca -= f.montant;
    if (/^7/.test(f.creditCompte)) produits += f.montant;
    if (/^6/.test(f.debitCompte)) charges += f.montant;
    if (/^60/.test(f.debitCompte)) achats += f.montant;
    if (/^6[1-3]/.test(f.debitCompte)) externes += f.montant;
    if (/^66/.test(f.debitCompte)) personnel += f.montant;
  }
  return { chiffreAffaires: Math.round(ca), tauxMargeBrute: pct(ca - achats, ca), poidsPersonnel: pct(personnel, ca), poidsChargesExternes: pct(externes, ca), tauxResultat: pct(produits - charges, ca) };
}

export function quartiles(valeurs: number[]) {
  const t = [...valeurs].sort((a, b) => a - b);
  const q = (p: number) => {
    const pos = (t.length - 1) * p, b = Math.floor(pos), r = pos - b;
    return t[b + 1] !== undefined ? t[b] + r * (t[b + 1] - t[b]) : t[b];
  };
  return { q1: Math.round(q(0.25) * 10) / 10, mediane: Math.round(q(0.5) * 10) / 10, q3: Math.round(q(0.75) * 10) / 10, n: t.length };
}

export type Position = { cle: string; libelle: string; valeur: number | null; q1: number; mediane: number; q3: number; n: number; appreciation: "favorable" | "dans_la_norme" | "a_surveiller" | "insuffisant" };

/** Compare un dossier à ses pairs ; « à surveiller » = quart le moins favorable. */
export function positionner(cible: Ratios, pairs: Ratios[], minPairs = 3): Position[] {
  return INDICATEURS.map((ind) => {
    const valeurs = pairs.map((p) => p[ind.cle]).filter((v): v is number => v !== null && Number.isFinite(v));
    const v = cible[ind.cle];
    if (valeurs.length < minPairs || v === null) return { cle: ind.cle, libelle: ind.libelle, valeur: v, q1: 0, mediane: 0, q3: 0, n: valeurs.length, appreciation: "insuffisant" as const };
    const q = quartiles(valeurs);
    const favorable = ind.sens === "haut" ? v >= q.q3 : v <= q.q1;
    const mauvais = ind.sens === "haut" ? v < q.q1 : v > q.q3;
    return { cle: ind.cle, libelle: ind.libelle, valeur: v, ...q, appreciation: favorable ? "favorable" : mauvais ? "a_surveiller" : "dans_la_norme" };
  });
}
