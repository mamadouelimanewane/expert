// Comptes de tiers individualisés : codes, comptes collectifs, lettrage automatique, balance âgée par tiers.
export type TypeTiers = "CLIENT" | "FOURNISSEUR" | "SALARIE" | "AUTRE";
export const COLLECTIF_PAR_TYPE: Record<TypeTiers, string> = { CLIENT: "411100", FOURNISSEUR: "401100", SALARIE: "422100", AUTRE: "471000" };
const PREFIXE: Record<TypeTiers, string> = { CLIENT: "C", FOURNISSEUR: "F", SALARIE: "S", AUTRE: "T" };

/** Compte relevant d'un compte de tiers (classe 4 : 40 à 47). */
export const compteDeTiers = (compte: string) => /^4[0-7]/.test(compte);

export function prochainCodeTiers(type: TypeTiers, existants: string[]): string {
  const p = PREFIXE[type];
  const max = existants.filter((c) => c.startsWith(p)).map((c) => Number(c.slice(1)) || 0).reduce((a, b) => Math.max(a, b), 0);
  return `${p}${String(max + 1).padStart(4, "0")}`;
}

/** Le compte de la ligne doit appartenir à la même famille (2 premiers chiffres) que le collectif du tiers. */
export const tiersCompatible = (compteLigne: string, collectif: string) => compteLigne.slice(0, 2) === collectif.slice(0, 2);

export type LigneLettrable = { id: string; compte: string; tiersId?: string | null; debit: number; credit: number; date: Date; piece?: string | null; validee: boolean; lettrage?: string | null };
const cents = (n: number) => Math.round(n * 100);

/**
 * Lettrage automatique, par compte et par tiers, en trois passes :
 *  1. lignes de même référence de pièce dont le solde est nul ;
 *  2. paires débit/crédit de même montant, la plus ancienne d'abord ;
 *  3. si tout ce qui reste du tiers est soldé, l'ensemble.
 * Renvoie des groupes d'identifiants, chacun soldé.
 */
export function lettrageAutomatique(lignes: LigneLettrable[]): string[][] {
  const groupes: string[][] = [];
  const parCle = new Map<string, LigneLettrable[]>();
  for (const l of lignes) {
    if (!l.validee || l.lettrage) continue;
    const k = `${l.compte}|${l.tiersId ?? ""}`;
    { const _l = parCle.get(k); if (_l) _l.push(l); else parCle.set(k, [l]); };
  }
  for (const liste of parCle.values()) {
    const libres = new Set(liste.map((l) => l.id));
    const prendre = (ids: string[]) => { ids.forEach((i) => libres.delete(i)); groupes.push(ids); };
    // 1. même pièce
    const parPiece = new Map<string, LigneLettrable[]>();
    for (const l of liste) if (l.piece) { const _l = parPiece.get(l.piece); if (_l) _l.push(l); else parPiece.set(l.piece, [l]); };
    for (const g of parPiece.values()) if (g.length >= 2 && g.some((l) => l.debit) && g.some((l) => l.credit) && g.reduce((s, l) => s + cents(l.debit) - cents(l.credit), 0) === 0) prendre(g.map((l) => l.id));
    // 2. paires de même montant
    const tri = [...liste].sort((a, b) => a.date.getTime() - b.date.getTime());
    for (const d of tri.filter((l) => l.debit > 0)) {
      if (!libres.has(d.id)) continue;
      const c = tri.find((x) => libres.has(x.id) && x.credit > 0 && cents(x.credit) === cents(d.debit));
      if (c) prendre([d.id, c.id]);
    }
    // 3. reste soldé
    const reste = liste.filter((l) => libres.has(l.id));
    if (reste.length >= 2 && reste.reduce((s, l) => s + cents(l.debit) - cents(l.credit), 0) === 0) prendre(reste.map((l) => l.id));
  }
  return groupes;
}

export type LigneAgee = { tiersId: string | null; debit: number; credit: number; date: Date; echeance?: Date | null; lettrage?: string | null };
/** Balance âgée par tiers, sur les lignes non lettrées, d'après l'échéance (sinon date + délai du tiers). */
export function balanceAgeeParTiers(lignes: LigneAgee[], delais: Map<string, number>, maintenant: Date) {
  const res = new Map<string, { aEchoir: number; j0_30: number; j31_60: number; j61_90: number; plus90: number; solde: number }>();
  for (const l of lignes) {
    if (l.lettrage || !l.tiersId) continue;
    const e = l.echeance ?? new Date(l.date.getTime() + (delais.get(l.tiersId) ?? 30) * 86_400_000);
    const j = Math.floor((maintenant.getTime() - e.getTime()) / 86_400_000);
    const m = l.debit - l.credit;
    const r = res.get(l.tiersId) ?? { aEchoir: 0, j0_30: 0, j31_60: 0, j61_90: 0, plus90: 0, solde: 0 };
    if (j < 0) r.aEchoir += m; else if (j <= 30) r.j0_30 += m; else if (j <= 60) r.j31_60 += m; else if (j <= 90) r.j61_90 += m; else r.plus90 += m;
    r.solde += m;
    res.set(l.tiersId, r);
  }
  for (const r of res.values()) for (const k of Object.keys(r) as (keyof typeof r)[]) r[k] = Math.round(r[k] * 100) / 100;
  return res;
}
