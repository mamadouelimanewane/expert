// Suivi par financement (ONG, projets) depuis le journal : dépenses ventilées sur la section analytique du projet,
// comparées au budget de la convention par rubrique, taux d'exécution et temps écoulé.
type Ventil = { sectionId: string; pct: number }[] | null;
type L = { compte: string; debit: number; credit: number; ventilation: unknown };
const r = (n: number) => Math.round(n);

export type RubriqueBudget = { rubrique: string; libelle: string; montant: number };
/** Une rubrique dont le code est numérique regroupe les comptes qui commencent par ce code ; sinon elle reste « non rattachée ». */
export function executionFinancement(lignes: L[], sectionId: string, budget: RubriqueBudget[], periode: { debut: Date | null; fin: Date | null }, aujourdHui = new Date()) {
  const part = (l: L) => ((l.ventilation as Ventil) ?? []).find((v) => v.sectionId === sectionId)?.pct ?? 0;
  const depenses = lignes.filter((l) => /^[26]/.test(l.compte) && part(l) > 0).map((l) => ({ compte: l.compte, montant: ((l.debit - l.credit) * part(l)) / 100 }));
  const rubriques = budget.map((b) => {
    const realise = /^\d+$/.test(b.rubrique) ? depenses.filter((d) => d.compte.startsWith(b.rubrique)).reduce((s, d) => s + d.montant, 0) : 0;
    return { ...b, realise: r(realise), taux: b.montant ? Math.round((realise / b.montant) * 100) : null, depassement: realise > b.montant };
  });
  const rattache = rubriques.reduce((s, x) => s + x.realise, 0), total = depenses.reduce((s, d) => s + d.montant, 0);
  const budgetTotal = budget.reduce((s, b) => s + b.montant, 0);
  const ecoule = periode.debut && periode.fin ? Math.max(0, Math.min(100, Math.round(((aujourdHui.getTime() - periode.debut.getTime()) / (periode.fin.getTime() - periode.debut.getTime())) * 100))) : null;
  return { rubriques, nonRattache: r(total - rattache), realiseTotal: r(total), budgetTotal: r(budgetTotal), tauxExecution: budgetTotal ? Math.round((total / budgetTotal) * 100) : null, tempsEcoule: ecoule };
}
