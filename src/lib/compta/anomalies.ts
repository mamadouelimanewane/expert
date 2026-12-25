// Contrôles d'anomalies et de fraude sur le journal : numérotation des factures de vente, dates inhabituelles,
// montants ronds répétés, doublons de factures fournisseurs. Ce sont des signaux à examiner, pas des conclusions.
const JOUR = 86_400_000;

/** Trous dans une suite de numéros de pièces (partie numérique finale, par préfixe). */
export function trousNumerotation(pieces: string[]) {
  const parPrefixe = new Map<string, number[]>();
  for (const p of pieces) {
    const m = p.trim().match(/^(.*?)(\d+)$/);
    if (!m) continue;
    const l = parPrefixe.get(m[1]); if (l) l.push(Number(m[2])); else parPrefixe.set(m[1], [Number(m[2])]);
  }
  const res: { prefixe: string; manquants: number[]; premier: number; dernier: number; doublons: number[] }[] = [];
  for (const [prefixe, nums] of parPrefixe) {
    if (nums.length < 3) continue;
    const tri = [...nums].sort((a, b) => a - b), vus = new Set<number>(), doublons: number[] = [], manquants: number[] = [];
    for (const n of tri) { if (vus.has(n)) doublons.push(n); vus.add(n); }
    for (let n = tri[0]; n <= tri[tri.length - 1] && manquants.length < 200; n++) if (!vus.has(n)) manquants.push(n);
    if (manquants.length || doublons.length) res.push({ prefixe, manquants, premier: tri[0], dernier: tri[tri.length - 1], doublons: [...new Set(doublons)] });
  }
  return res;
}

type E = { id: string; journal: string; numero: number | null; date: Date; piece: string | null; libelle: string; createdAt: Date };
/** Écritures datées un samedi ou un dimanche, et écritures saisies plus de `jours` après la fin de l'exercice. */
export function datesInhabituelles(ecritures: E[], finExercice: Date, jours = 0) {
  const weekend = ecritures.filter((e) => [0, 6].includes(e.date.getUTCDay()));
  const tardives = ecritures.filter((e) => e.createdAt.getTime() > finExercice.getTime() + (jours + 1) * JOUR);
  return { weekend, tardives };
}

/** Montants ronds (multiples de 100 000) répétés au moins `seuil` fois sur un même compte de charge ou de produit. */
export function montantsRondsRepetes(lignes: { compte: string; debit: number; credit: number }[], seuil = 3) {
  const m = new Map<string, number>();
  for (const l of lignes) {
    if (!/^[67]/.test(l.compte)) continue;
    const v = l.debit || l.credit;
    if (v >= 100_000 && v % 100_000 === 0) { const k = `${l.compte}|${v}`; m.set(k, (m.get(k) ?? 0) + 1); }
  }
  return [...m.entries()].filter(([, n]) => n >= seuil).map(([k, n]) => { const [compte, montant] = k.split("|"); return { compte, montant: Number(montant), occurrences: n }; }).sort((a, b) => b.occurrences - a.occurrences);
}

/** Doublons probables de factures fournisseurs : même tiers, même montant, écritures différentes à moins de `jours` jours. */
export function doublonsFournisseurs(lignes: { ecritureId: string; tiersId: string | null; compte: string; credit: number; date: Date }[], jours = 7) {
  const factures = lignes.filter((l) => l.tiersId && /^40/.test(l.compte) && l.credit > 0).sort((a, b) => a.date.getTime() - b.date.getTime());
  const parCle = new Map<string, typeof factures>();
  for (const f of factures) { const k = `${f.tiersId}|${Math.round(f.credit)}`; const l = parCle.get(k); if (l) l.push(f); else parCle.set(k, [f]); }
  const res: { tiersId: string; montant: number; ecritures: string[]; dates: Date[] }[] = [];
  for (const groupe of parCle.values()) {
    for (let i = 1; i < groupe.length; i++) {
      const a = groupe[i - 1], b = groupe[i];
      if (a.ecritureId !== b.ecritureId && b.date.getTime() - a.date.getTime() <= jours * JOUR) res.push({ tiersId: a.tiersId!, montant: Math.round(a.credit), ecritures: [a.ecritureId, b.ecritureId], dates: [a.date, b.date] });
    }
  }
  return res;
}
