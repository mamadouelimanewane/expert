// Amortissements dérogatoires : écart entre l'amortissement fiscal (plan fiscal du bien) et l'amortissement comptable.
// Dotation (D 851 / C 151) quand le fiscal dépasse le comptable, reprise (D 151 / C 861) dans le cas inverse.
import { genererPlanAmortissement, type MethodeAmortissement } from "@/lib/amortissement";
import type { Ligne } from "./journal";

type Bien = { code: string; label: string; value: number; residualValue: number; usefulLifeYears: number | null; depreciationMethod: string; fiscalMethod: string | null; fiscalLifeYears: number | null; serviceDate: Date | null; purchaseDate: Date };
const r2 = (n: number) => Math.round(n * 100) / 100;
const dotation = (b: Bien, methode: string, duree: number, annee: number) => genererPlanAmortissement({ valeurOrigine: b.value, dureeAnnees: duree, methode: (methode as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: b.residualValue, dateMiseEnService: b.serviceDate ?? b.purchaseDate }).lignes.find((l) => l.annee === annee)?.dotation ?? 0;

export function derogatoiresExercice(biens: Bien[], annee: number) {
  return biens.filter((b) => b.usefulLifeYears && (b.fiscalMethod || b.fiscalLifeYears)).map((b) => {
    const comptable = r2(dotation(b, b.depreciationMethod, b.usefulLifeYears!, annee));
    const fiscal = r2(dotation(b, b.fiscalMethod || b.depreciationMethod, b.fiscalLifeYears || b.usefulLifeYears!, annee));
    return { code: b.code, label: b.label, comptable, fiscal, ecart: r2(fiscal - comptable) };
  }).filter((x) => x.ecart !== 0);
}

export function lignesDerogatoires(detail: { code: string; ecart: number }[], comptes: { amortDerogatoires: string; dotationsReglementees: string; reprisesReglementees: string }, annee: number): Ligne[] {
  const dot = r2(detail.filter((d) => d.ecart > 0).reduce((s, d) => s + d.ecart, 0)), rep = r2(-detail.filter((d) => d.ecart < 0).reduce((s, d) => s + d.ecart, 0));
  return [
    ...(dot ? [{ compte: comptes.dotationsReglementees, libelle: `Amortissements dérogatoires ${annee}`, debit: dot, credit: 0 }, { compte: comptes.amortDerogatoires, libelle: `Amortissements dérogatoires ${annee}`, debit: 0, credit: dot }] : []),
    ...(rep ? [{ compte: comptes.amortDerogatoires, libelle: `Reprise d'amortissements dérogatoires ${annee}`, debit: rep, credit: 0 }, { compte: comptes.reprisesReglementees, libelle: `Reprise d'amortissements dérogatoires ${annee}`, debit: 0, credit: rep }] : []),
  ];
}
