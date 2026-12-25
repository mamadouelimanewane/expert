// TVA approfondie : chiffre d'affaires et TVA collectée par taux, autoliquidation des prestations de non-résidents,
// rapprochement du chiffre d'affaires déclaré avec la comptabilité. Règles à confirmer par un praticien.
import type { Ligne } from "./journal";

type L = { ecritureId: string; compte: string; debit: number; credit: number; tiersId?: string | null };
const r = (n: number) => Math.round(n);
const TAUX_CONNUS = [0, 10, 18];

/** Ventes du mois par taux : base HT (70x) et TVA collectée (443x) de chaque écriture, taux arrondi au taux connu le plus proche. */
export function ventilationParTaux(lignes: L[]) {
  const parE = new Map<string, L[]>();
  for (const l of lignes) { const x = parE.get(l.ecritureId); if (x) x.push(l); else parE.set(l.ecritureId, [l]); }
  const res = new Map<number, { taux: number; base: number; tva: number; ecritures: number }>();
  let atypiques = 0;
  for (const ls of parE.values()) {
    const base = ls.filter((l) => /^70[1-7]/.test(l.compte)).reduce((s, l) => s + l.credit - l.debit, 0);
    if (Math.abs(base) < 1) continue;
    const tva = ls.filter((l) => /^443/.test(l.compte) && !/^4435/.test(l.compte)).reduce((s, l) => s + l.credit - l.debit, 0);
    const apparent = (tva / base) * 100;
    const taux = TAUX_CONNUS.reduce((a, b) => (Math.abs(b - apparent) < Math.abs(a - apparent) ? b : a));
    if (Math.abs(taux - apparent) > 0.5) atypiques++;
    const x = res.get(taux) ?? { taux, base: 0, tva: 0, ecritures: 0 };
    x.base += base; x.tva += tva; x.ecritures++;
    res.set(taux, x);
  }
  return { taux: [...res.values()].sort((a, b) => b.taux - a.taux).map((x) => ({ ...x, base: r(x.base), tva: r(x.tva) })), atypiques };
}

/** Autoliquidation : sur les charges (6x) des écritures d'un fournisseur non résident, TVA collectée et déductible du même montant. */
export function lignesAutoliquidation(lignes: L[], nonResidents: Set<string>, taux: number, comptes: { tvaAutoliquidee: string; tvaDeductible: string }, periode: string) {
  const parE = new Map<string, L[]>();
  for (const l of lignes) { const x = parE.get(l.ecritureId); if (x) x.push(l); else parE.set(l.ecritureId, [l]); }
  let base = 0, n = 0;
  for (const ls of parE.values()) {
    if (!ls.some((l) => /^40/.test(l.compte) && l.tiersId && nonResidents.has(l.tiersId))) continue;
    if (ls.some((l) => /^445/.test(l.compte))) continue; // TVA déjà comptabilisée sur la facture
    base += ls.filter((l) => /^6/.test(l.compte)).reduce((s, l) => s + l.debit - l.credit, 0);
    n++;
  }
  const tva = Math.round((base * taux) / 100);
  const lib = `TVA autoliquidée ${periode} (prestations de non-résidents)`;
  const ecriture: Ligne[] = tva > 0 ? [{ compte: comptes.tvaDeductible, libelle: lib, debit: tva, credit: 0 }, { compte: comptes.tvaAutoliquidee, libelle: lib, debit: 0, credit: tva }] : [];
  return { base: r(base), tva, factures: n, lignes: ecriture };
}

/** Écart entre le chiffre d'affaires et la TVA retenus dans le projet de déclaration et ceux du journal aujourd'hui. */
export function rapprochementDeclare(declare: { caHT?: number; collectee?: number } | null, journal: { caHT: number; collectee: number }) {
  if (!declare) return { statut: "NON_PREPAREE" as const, ecartCA: null, ecartTVA: null };
  const ecartCA = r(journal.caHT - (declare.caHT ?? 0)), ecartTVA = r(journal.collectee - (declare.collectee ?? 0));
  return { statut: Math.abs(ecartCA) < 1 && Math.abs(ecartTVA) < 1 ? ("CONCORDANT" as const) : ("ECART" as const), ecartCA, ecartTVA };
}

/** Lit le calcul enregistré dans les notes d'un projet de déclaration (« … : {json} »). */
export function calculDepuisNotes(notes: string | null): { caHT?: number; collectee?: number } | null {
  if (!notes) return null;
  const m = notes.match(/\{.*\}/);
  if (!m) return null;
  try { const j = JSON.parse(m[0]); return { caHT: Number(j.caHT) || 0, collectee: Number(j.collectee) || 0 }; } catch { return null; }
}
