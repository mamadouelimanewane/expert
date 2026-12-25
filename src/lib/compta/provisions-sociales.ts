// Subventions d'investissement, provisions sociales (congés payés, indemnités de fin de carrière) et archivage scellé.
// Règles par défaut à faire valider par un praticien (convention collective applicable, barème des indemnités).
import { createHash } from "node:crypto";
import { genererPlanAmortissement, type MethodeAmortissement } from "@/lib/amortissement";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Reprise annuelle d'une subvention d'investissement au rythme des amortissements du bien financé (D 141 / C 799). */
export function repriseSubvention(montant: number, bien: { value: number; residualValue: number; usefulLifeYears: number | null; depreciationMethod: string; serviceDate: Date | null; purchaseDate: Date }, annee: number): number {
  if (!bien.usefulLifeYears) return 0; // bien non amortissable : reprise sur la durée d'inaliénabilité, à saisir manuellement
  const plan = genererPlanAmortissement({ valeurOrigine: bien.value, dureeAnnees: bien.usefulLifeYears, methode: (bien.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: bien.residualValue, dateMiseEnService: bien.serviceDate ?? bien.purchaseDate });
  if (!plan.baseAmortissable) return 0;
  const l = plan.lignes.find((x) => x.annee === annee);
  return l ? r2((montant * l.dotation) / plan.baseAmortissable) : 0;
}

export type Salarie = { nom: string; salaireMensuel: number; anciennete: number; joursAcquis: number; joursPris: number };

/** Congés payés acquis non pris à la clôture : salaire journalier (mensuel / 26 jours ouvrables) × jours restants, majoré des charges sociales. */
export function provisionCongesPayes(salaries: Salarie[], tauxCharges = 0) {
  const detail = salaries.map((s) => { const jours = Math.max(0, s.joursAcquis - s.joursPris); const brut = r2((s.salaireMensuel / 26) * jours); return { nom: s.nom, jours, brut, charges: r2(brut * tauxCharges / 100), total: r2(brut * (1 + tauxCharges / 100)) }; });
  return { detail, total: r2(detail.reduce((t, d) => t + d.total, 0)) };
}

/** Barème par défaut des indemnités de fin de carrière (convention collective interprofessionnelle, à vérifier) :
 *  25 % du salaire mensuel par année jusqu'à 5 ans, 30 % de la 6e à la 10e, 40 % au-delà. */
export const BAREME_IFC = [{ jusqua: 5, taux: 25 }, { jusqua: 10, taux: 30 }, { jusqua: Infinity, taux: 40 }];
export function indemniteFinCarriere(salaireMensuel: number, anciennete: number, bareme = BAREME_IFC): number {
  let reste = Math.max(0, anciennete), debut = 0, total = 0;
  for (const t of bareme) { const annees = Math.min(reste, t.jusqua - debut); if (annees <= 0) break; total += annees * salaireMensuel * t.taux / 100; reste -= annees; debut = t.jusqua; }
  return r2(total);
}
export function provisionIFC(salaries: Salarie[], bareme = BAREME_IFC) {
  const detail = salaries.map((s) => ({ nom: s.nom, anciennete: s.anciennete, indemnite: indemniteFinCarriere(s.salaireMensuel, s.anciennete, bareme) }));
  return { detail, total: r2(detail.reduce((t, d) => t + d.indemnite, 0)) };
}

/** Empreinte SHA-256 des écritures validées d'un exercice, indépendante de l'ordre de lecture. */
export function empreinteEcritures(ecritures: { journal: string; numero: number | null; date: Date; piece: string | null; libelle: string; lignes: { compte: string; debit: number; credit: number; libelle: string | null }[] }[]) {
  const canon = ecritures.map((e) => [e.journal, e.numero ?? 0, e.date.toISOString().slice(0, 10), e.piece ?? "", e.libelle, ...e.lignes.map((l) => `${l.compte}|${r2(l.debit).toFixed(2)}|${r2(l.credit).toFixed(2)}|${l.libelle ?? ""}`).sort()].join("\u001f")).sort();
  const totalDebit = r2(ecritures.reduce((t, e) => t + e.lignes.reduce((s, l) => s + l.debit, 0), 0));
  return { empreinte: createHash("sha256").update(canon.join("\u001e")).digest("hex"), nombreEcritures: ecritures.length, totalDebit };
}
