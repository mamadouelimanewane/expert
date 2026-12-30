// Moteur de paie paramétrable : pour un pays sans moteur intégré, le cabinet saisit les cotisations, le barème de
// l'impôt sur les salaires et leurs sources. Aucun taux n'est fourni par défaut. Les paramètres ne servent aux
// bulletins qu'une fois validés par un expert du cabinet.

export type Cotisation = { code: string; libelle: string; nature: "SOCIAL" | "IMPOT"; assiette: "BRUT" | "IMPOSABLE"; plafondMensuel: number | null; tauxSalarial: number; tauxPatronal: number; deductibleIR: boolean };
export type Tranche = { jusqua: number | null; taux: number };
export type Bareme = { periode: "MENSUEL" | "ANNUEL"; tranches: Tranche[]; quotient: { actif: boolean; partBase: number; partConjoint: number; partEnfant: number; partsMax: number } };
export type Options = { abattementPct: number; abattementPlafondMensuel: number | null; transportExonereMensuel: number; heuresMensuelles: number; majorationHeuresSupPct: number };
export type ParamsPaie = { pays: string; version: string; cotisations: Cotisation[]; bareme: Bareme; options: Options };
export type EntreePaie = { baseSalary: number; absencesDays: number; overtimeHours: number; bonuses: number; transportAllowance: number; benefitsInKind?: number; maritalStatus: string; childrenCount: number };

export const PARAMS_VIDES = (pays: string): Omit<ParamsPaie, "version"> => ({
  pays, cotisations: [],
  bareme: { periode: "ANNUEL", tranches: [], quotient: { actif: false, partBase: 1, partConjoint: 0, partEnfant: 0, partsMax: 1 } },
  options: { abattementPct: 0, abattementPlafondMensuel: null, transportExonereMensuel: 0, heuresMensuelles: 173.33, majorationHeuresSupPct: 0 },
});

/** Impôt progressif par tranches (montants cumulés : « jusqu'à » = borne haute de la tranche). */
export function impotProgressif(base: number, tranches: Tranche[]) {
  let reste = Math.max(0, base), bas = 0, impot = 0;
  for (const t of [...tranches].sort((a, b) => (a.jusqua ?? Infinity) - (b.jusqua ?? Infinity))) {
    const haut = t.jusqua ?? Infinity;
    const part = Math.max(0, Math.min(reste, haut - bas));
    impot += (part * t.taux) / 100; reste -= part; bas = haut;
    if (reste <= 0) break;
  }
  return impot;
}

export function partsFiscales(b: Bareme["quotient"], situation: string, enfants: number) {
  if (!b.actif) return 1;
  const conjoint = ["MARIE", "MARIEE"].includes(situation.toUpperCase()) ? b.partConjoint : 0;
  return Math.min(b.partsMax || 99, b.partBase + conjoint + enfants * b.partEnfant);
}

/** Erreurs bloquantes d'un jeu de paramètres avant validation. */
export function controlerParams(p: ParamsPaie, sources: { libelle: string; url: string }[]) {
  const e: string[] = [];
  if (!p.cotisations.length) e.push("Aucune cotisation saisie.");
  if (!p.bareme.tranches.length) e.push("Barème de l'impôt sur les salaires vide.");
  if (p.bareme.tranches.filter((t) => t.jusqua === null).length !== 1) e.push("Le barème doit avoir une seule dernière tranche sans plafond.");
  if (p.cotisations.some((c) => c.tauxSalarial < 0 || c.tauxPatronal < 0 || c.tauxSalarial > 50 || c.tauxPatronal > 50)) e.push("Taux de cotisation hors de 0 à 50 %.");
  if (p.bareme.tranches.some((t) => t.taux < 0 || t.taux > 60)) e.push("Taux d'impôt hors de 0 à 60 %.");
  if (!sources.some((s) => s.libelle.trim())) e.push("Citez au moins une source (texte de loi, barème officiel, circulaire).");
  return e;
}

export function calculerPaieParametree(p: ParamsPaie, x: EntreePaie) {
  const o = p.options;
  const salaireBase = x.baseSalary * (1 - Math.min(30, Math.max(0, x.absencesDays)) / 30);
  const tauxHoraire = o.heuresMensuelles ? x.baseSalary / o.heuresMensuelles : 0;
  const heuresSup = x.overtimeHours * tauxHoraire * (1 + o.majorationHeuresSupPct / 100);
  const avantages = x.benefitsInKind ?? 0;
  const transportImposable = Math.max(0, x.transportAllowance - o.transportExonereMensuel);
  const brut = salaireBase + heuresSup + x.bonuses + avantages + x.transportAllowance;
  const brutSoumis = brut - (x.transportAllowance - transportImposable);
  const lignes: { code: string; libelle: string; base: number; salarial: number; patronal: number; nature: string }[] = [];
  let social = 0, patronal = 0, deductible = 0;
  for (const c of p.cotisations.filter((c) => c.nature === "SOCIAL")) {
    const base = c.plafondMensuel ? Math.min(brutSoumis, c.plafondMensuel) : brutSoumis;
    const s = (base * c.tauxSalarial) / 100, pa = (base * c.tauxPatronal) / 100;
    social += s; patronal += pa; if (c.deductibleIR) deductible += s;
    lignes.push({ code: c.code, libelle: c.libelle, base: Math.round(base), salarial: Math.round(s), patronal: Math.round(pa), nature: c.nature });
  }
  const abattement = Math.min((brutSoumis - deductible) * o.abattementPct / 100, o.abattementPlafondMensuel ?? Infinity);
  const imposable = Math.max(0, brutSoumis - deductible - abattement);
  const parts = partsFiscales(p.bareme.quotient, x.maritalStatus, x.childrenCount);
  const mult = p.bareme.periode === "ANNUEL" ? 12 : 1;
  const ir = (impotProgressif((imposable * mult) / parts, p.bareme.tranches) * parts) / mult;
  let autresImpots = 0;
  for (const c of p.cotisations.filter((c) => c.nature === "IMPOT")) {
    const assiette = c.assiette === "IMPOSABLE" ? imposable : brutSoumis;
    const base = c.plafondMensuel ? Math.min(assiette, c.plafondMensuel) : assiette;
    const s = (base * c.tauxSalarial) / 100, pa = (base * c.tauxPatronal) / 100;
    autresImpots += s; patronal += pa;
    lignes.push({ code: c.code, libelle: c.libelle, base: Math.round(base), salarial: Math.round(s), patronal: Math.round(pa), nature: c.nature });
  }
  const taxes = ir + autresImpots;
  return {
    grossSalary: Math.round(brut), taxableIncome: Math.round(imposable), socialSecurity: Math.round(social), taxes: Math.round(taxes),
    netSalary: Math.round(brut - social - taxes), employerContributions: Math.round(patronal),
    detail: { moteur: "PARAMETRABLE", pays: p.pays, version: p.version, salaireBase: Math.round(salaireBase), heuresSup: Math.round(heuresSup), abattement: Math.round(abattement), parts, impotSurSalaire: Math.round(ir), lignes },
    avertissements: [`Paramètres de paie saisis par le cabinet (${p.pays}, version ${p.version}) : vérifier avant émission.`],
  };
}
