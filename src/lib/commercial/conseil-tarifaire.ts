// ─────────────────────────────────────────────────────────────────────────────
// Conseil tarifaire : à partir des propositions déjà acceptées par les clients
// du cabinet, quelle fourchette d'honoraires mensuels pour un nouveau dossier
// de taille comparable ? (Données du cabinet uniquement.)
// ─────────────────────────────────────────────────────────────────────────────

export type Reference = { mensuelHT: number; chiffreAffaires: number | null; type: string };

export const TRANCHES_CA: { id: string; libelle: string; min: number; max: number }[] = [
  { id: "tpe", libelle: "moins de 50 M FCFA", min: 0, max: 50_000_000 },
  { id: "pme", libelle: "50 à 500 M FCFA", min: 50_000_000, max: 500_000_000 },
  { id: "eti", libelle: "500 M à 5 Md FCFA", min: 500_000_000, max: 5_000_000_000 },
  { id: "ge", libelle: "plus de 5 Md FCFA", min: 5_000_000_000, max: Infinity },
];

export function trancheDe(ca: number | null) {
  return ca === null ? null : TRANCHES_CA.find((t) => ca >= t.min && ca < t.max) ?? null;
}

const q = (t: number[], p: number) => {
  const pos = (t.length - 1) * p, b = Math.floor(pos), r = pos - b;
  return t[b + 1] !== undefined ? t[b] + r * (t[b + 1] - t[b]) : t[b];
};
const arrondi = (n: number) => Math.round(n / 5_000) * 5_000;

export function conseilTarifaire(refs: Reference[], cible: { chiffreAffaires: number | null; type?: string }) {
  const tranche = trancheDe(cible.chiffreAffaires);
  const memeTranche = refs.filter((r) => tranche && trancheDe(r.chiffreAffaires)?.id === tranche.id && (!cible.type || r.type === cible.type));
  const base = memeTranche.length >= 3 ? memeTranche : refs.filter((r) => !cible.type || r.type === cible.type);
  if (base.length < 3) return { suffisant: false as const, nombre: base.length, tranche: tranche?.libelle ?? null };
  const t = base.map((r) => r.mensuelHT).sort((a, b) => a - b);
  return {
    suffisant: true as const, nombre: base.length, tranche: tranche?.libelle ?? null, reference: memeTranche.length >= 3 ? "tranche" : "portefeuille",
    bas: arrondi(q(t, 0.25)), median: arrondi(q(t, 0.5)), haut: arrondi(q(t, 0.75)),
  };
}
