// Comptabilité analytique (ventilation des lignes de charges et produits par section) et suivi budgétaire.
import type { Ventilation } from "./journal";

type L = { compte: string; debit: number; credit: number; date: Date; ventilation?: unknown };
const r2 = (n: number) => Math.round(n * 100) / 100;
const vent = (v: unknown): Ventilation => (Array.isArray(v) ? (v as Ventilation) : []);

/** Résultat par section : charges (classe 6), produits (classe 7), résultat ; et ce qui n'est pas ventilé. */
export function resultatParSection(lignes: L[], sections: { id: string; axe: string }[], axe: string) {
  const ids = new Set(sections.filter((s) => s.axe === axe).map((s) => s.id));
  const res = new Map<string, { charges: number; produits: number }>();
  const nonVentile = { charges: 0, produits: 0 };
  for (const l of lignes) {
    const cl = l.compte[0];
    if (cl !== "6" && cl !== "7") continue;
    const m = cl === "6" ? l.debit - l.credit : l.credit - l.debit;
    const parts = vent(l.ventilation).filter((v) => ids.has(v.sectionId));
    const totalPct = parts.reduce((s, v) => s + v.pct, 0);
    for (const v of parts) {
      const r = res.get(v.sectionId) ?? { charges: 0, produits: 0 };
      if (cl === "6") r.charges += (m * v.pct) / 100; else r.produits += (m * v.pct) / 100;
      res.set(v.sectionId, r);
    }
    const reste = m * (1 - totalPct / 100);
    if (cl === "6") nonVentile.charges += reste; else nonVentile.produits += reste;
  }
  return {
    sections: [...res.entries()].map(([sectionId, r]) => ({ sectionId, charges: r2(r.charges), produits: r2(r.produits), resultat: r2(r.produits - r.charges) })),
    nonVentile: { charges: r2(nonVentile.charges), produits: r2(nonVentile.produits) },
  };
}

export type BudgetLigne = { id: string; compte: string; sectionId: string | null; mensuel: number[] };

/** Budget et réalisé cumulés jusqu'au mois indiqué (index 0 à 11 dans l'exercice), écart et taux de consommation. */
export function budgetVsRealise(budgets: BudgetLigne[], lignes: L[], moisExercice: string[], jusquAuMois: number) {
  const moisRetenus = new Set(moisExercice.slice(0, jusquAuMois + 1));
  return budgets.map((b) => {
    const budget = r2(b.mensuel.slice(0, jusquAuMois + 1).reduce((s, x) => s + (Number(x) || 0), 0));
    const annuel = r2(b.mensuel.reduce((s, x) => s + (Number(x) || 0), 0));
    let realise = 0;
    for (const l of lignes) {
      if (!l.compte.startsWith(b.compte) || !moisRetenus.has(l.date.toISOString().slice(0, 7))) continue;
      const m = l.compte[0] === "7" ? l.credit - l.debit : l.debit - l.credit;
      if (!b.sectionId) realise += m;
      else realise += (m * (vent(l.ventilation).find((v) => v.sectionId === b.sectionId)?.pct ?? 0)) / 100;
    }
    realise = r2(realise);
    return { id: b.id, compte: b.compte, sectionId: b.sectionId, annuel, budget, realise, ecart: r2(realise - budget), taux: budget ? Math.round((realise / budget) * 100) : null };
  });
}

/** Répartit un montant annuel en 12 mensualités (arrondi absorbé par le dernier mois). */
export function mensualiser(annuel: number): number[] {
  const m = Math.floor((annuel / 12) * 100) / 100;
  return [...Array(11).fill(m), r2(annuel - m * 11)];
}
