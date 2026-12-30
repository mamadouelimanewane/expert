// Seuil de rentabilité, marge de sécurité et effet d'une variation de prix ou de volume.

export type ChargeClassee = { compte: string; libelle: string; montant: number; variable: boolean };

/** Classement par défaut : achats consommés, transports et sous-traitance variables ; le reste fixe. À ajuster. */
export const estVariableParDefaut = (compte: string) => /^(60|61|621|622|6324|6052)/.test(compte);

export function pointMort(o: { chiffreAffaires: number; charges: ChargeClassee[]; joursExercice?: number }) {
  const variables = o.charges.filter((c) => c.variable).reduce((s, c) => s + c.montant, 0);
  const fixes = o.charges.filter((c) => !c.variable).reduce((s, c) => s + c.montant, 0);
  const mcv = o.chiffreAffaires - variables;
  const tauxMcv = o.chiffreAffaires ? mcv / o.chiffreAffaires : 0;
  const seuil = tauxMcv > 0 ? fixes / tauxMcv : null;
  const jours = o.joursExercice ?? 360;
  return {
    chiffreAffaires: Math.round(o.chiffreAffaires), chargesVariables: Math.round(variables), chargesFixes: Math.round(fixes),
    margeSurCoutVariable: Math.round(mcv), tauxMarge: Math.round(tauxMcv * 1000) / 10, resultat: Math.round(mcv - fixes),
    seuil: seuil === null ? null : Math.round(seuil),
    margeSecurite: seuil === null ? null : Math.round(o.chiffreAffaires - seuil),
    indiceSecurite: seuil === null || !o.chiffreAffaires ? null : Math.round(((o.chiffreAffaires - seuil) / o.chiffreAffaires) * 1000) / 10,
    pointMortJours: seuil === null || !o.chiffreAffaires ? null : Math.round((seuil / o.chiffreAffaires) * jours),
    levier: mcv - fixes ? Math.round((mcv / (mcv - fixes)) * 10) / 10 : null,
  };
}

/** Résultat si le prix varie de dp % et le volume de dv % (charges variables proportionnelles au volume). */
export function simuler(o: { chiffreAffaires: number; chargesVariables: number; chargesFixes: number }, dpPct: number, dvPct: number) {
  const ca = o.chiffreAffaires * (1 + dpPct / 100) * (1 + dvPct / 100);
  const cv = o.chargesVariables * (1 + dvPct / 100);
  return { chiffreAffaires: Math.round(ca), resultat: Math.round(ca - cv - o.chargesFixes) };
}

/** Baisse de volume qu'une baisse de prix impose de compenser par plus de volume pour garder la même marge. */
export function volumeCompensateur(tauxMargePct: number, baissePrixPct: number) {
  const m = tauxMargePct / 100, b = baissePrixPct / 100;
  if (m - b <= 0) return null;
  return Math.round((b / (m - b)) * 1000) / 10;
}
