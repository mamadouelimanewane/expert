// Impôts différés en consolidation : les éliminations et retraitements qui modifient le résultat consolidé
// en créant une différence temporaire (marge interne en stock, plus-value interne sur immobilisation…)
// donnent un impôt différé actif (résultat diminué) ou passif (résultat augmenté). Fonctions pures.
const r2 = (n: number) => Math.round(n * 100) / 100;

export type EliminationID = { id: string; type: string; debitAccount: string; creditAccount: string; amount: number; buyerEntityId: string | null; sellerEntityId: string | null };
export type DifferenceManuelle = { id: string; libelle: string; entityId: string | null; base: number; sens: "ACTIF" | "PASSIF" };

const gestion = (c: string) => /^[678]/.test(c);
const capitaux = (c: string) => /^1[0-3]/.test(c);
const bilan = (c: string) => /^[2-5]/.test(c);

/** Incidence d'une élimination sur le résultat consolidé (+ = résultat augmenté). */
export function incidenceResultat(e: Pick<EliminationID, "debitAccount" | "creditAccount" | "amount">) {
  return r2((gestion(e.creditAccount) ? e.amount : 0) - (gestion(e.debitAccount) ? e.amount : 0));
}

/**
 * Différence temporaire : l'élimination touche le résultat et un compte de bilan (stock, immobilisation, créance) qui se
 * retournera. Elle est permanente quand la contrepartie est en capitaux propres (dividendes internes) ou en résultat.
 */
export function impotsDifferes(eliminations: EliminationID[], manuelles: DifferenceManuelle[], taux: Map<string, number>, tauxDefaut: number) {
  const tauxDe = (id: string | null) => (id && taux.has(id) ? taux.get(id)! : tauxDefaut);
  const lignes: { source: string; libelle: string; base: number; taux: number; ida: number; idp: number; nature: "TEMPORAIRE" | "PERMANENTE" | "SANS_INCIDENCE" }[] = [];
  for (const e of eliminations) {
    const inc = incidenceResultat(e);
    const autre = gestion(e.debitAccount) ? e.creditAccount : e.debitAccount;
    const nature = inc === 0 ? "SANS_INCIDENCE" : capitaux(autre) || !bilan(autre) ? "PERMANENTE" : "TEMPORAIRE";
    // Le taux est celui de l'entité qui détient l'actif concerné (l'acheteur), à défaut le vendeur.
    const t = tauxDe(e.buyerEntityId ?? e.sellerEntityId);
    const id = nature === "TEMPORAIRE" ? r2((Math.abs(inc) * t) / 100) : 0;
    lignes.push({ source: "Élimination", libelle: `${e.type || "Élimination"} (${e.debitAccount} / ${e.creditAccount})`, base: inc, taux: t, ida: inc < 0 ? id : 0, idp: inc > 0 ? id : 0, nature });
  }
  for (const m of manuelles) {
    const t = tauxDe(m.entityId);
    const id = r2((Math.abs(m.base) * t) / 100);
    lignes.push({ source: "Retraitement", libelle: m.libelle, base: m.sens === "ACTIF" ? -Math.abs(m.base) : Math.abs(m.base), taux: t, ida: m.sens === "ACTIF" ? id : 0, idp: m.sens === "PASSIF" ? id : 0, nature: "TEMPORAIRE" });
  }
  const ida = r2(lignes.reduce((s, l) => s + l.ida, 0)), idp = r2(lignes.reduce((s, l) => s + l.idp, 0));
  return { lignes, ida, idp, net: r2(ida - idp) };
}
