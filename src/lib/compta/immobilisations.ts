// Immobilisations de bout en bout : cession ou mise au rebut, tableau des immobilisations et des amortissements.
import { genererPlanAmortissement, valeurNetteComptable, type MethodeAmortissement } from "@/lib/amortissement";
import type { Ligne } from "./journal";
import { COMPTES_PAR_DEFAUT, type ComptesDossier } from "./parametres";
import { comptesImmobilisation } from "./generateurs";

const r2 = (n: number) => Math.round(n * 100) / 100;
export type Immo = { id: string; code: string; label: string; category: string; value: number; purchaseDate: Date; serviceDate: Date | null; usefulLifeYears: number | null; residualValue: number; depreciationMethod: string; status: string; disposalDate?: Date | null; disposalPrice?: number | null };
const versAmort = (i: Immo) => ({ valeurOrigine: i.value, dureeAnnees: i.usefulLifeYears, methode: (i.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: i.residualValue, dateMiseEnService: i.serviceDate ?? i.purchaseDate });

/** Amortissements cumulés à la date de sortie : cumul des exercices clos + dotation de l'exercice au prorata des mois. */
export function amortissementALaSortie(i: Immo, date: Date) {
  if (!i.usefulLifeYears) return { cumulAnterieur: 0, complementaire: 0, total: 0 };
  const v = valeurNetteComptable(versAmort(i), date);
  const service = i.serviceDate ?? i.purchaseDate;
  const debutMois = service.getUTCFullYear() === date.getUTCFullYear() ? service.getUTCMonth() : 0;
  const moisAnnee = 12 - debutMois;
  const mois = Math.max(0, date.getUTCMonth() - debutMois + 1);
  const complementaire = r2(moisAnnee ? (v.dotationExercice * Math.min(mois, moisAnnee)) / moisAnnee : 0);
  return { cumulAnterieur: v.cumul, complementaire, total: r2(Math.min(i.value - i.residualValue, v.cumul + complementaire)) };
}

/** Écriture de sortie : dotation complémentaire, annulation de la valeur d'origine et des amortissements, VNC en 81x, prix en 82x. */
export function ecritureCession(i: Immo, date: Date, prix: number, comptes: Partial<ComptesDossier> = {}): { lignes: Ligne[]; vnc: number; plusValue: number } {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const c = comptesImmobilisation(i.category);
  const a = amortissementALaSortie(i, date);
  const vnc = r2(i.value - a.total);
  const lib = `Sortie ${i.code} ${i.label}`.slice(0, 200);
  const lignes: Ligne[] = [
    ...(a.complementaire ? [{ compte: k.dotations, libelle: `Dotation complémentaire ${i.code}`, debit: a.complementaire, credit: 0 }, { compte: c.amort, libelle: `Dotation complémentaire ${i.code}`, debit: 0, credit: a.complementaire }] : []),
    ...(a.total ? [{ compte: c.amort, libelle: lib, debit: a.total, credit: 0 }] : []),
    ...(vnc ? [{ compte: k.vncCessions, libelle: lib, debit: vnc, credit: 0 }] : []),
    { compte: c.immo, libelle: lib, debit: 0, credit: r2(i.value) },
    ...(prix > 0 ? [{ compte: k.creancesCessions, libelle: `Prix de cession ${i.code}`, debit: r2(prix), credit: 0 }, { compte: k.produitsCessions, libelle: `Prix de cession ${i.code}`, debit: 0, credit: r2(prix) }] : []),
  ];
  return { lignes, vnc, plusValue: r2(prix - vnc) };
}

/** Tableau des immobilisations et des amortissements de l'exercice, par catégorie comptable. */
export function tableauImmobilisations(immos: Immo[], debut: Date, fin: Date) {
  const lignes = new Map<string, { compte: string; brutDebut: number; acquisitions: number; sorties: number; brutFin: number; amortDebut: number; dotations: number; reprises: number; amortFin: number }>();
  for (const i of immos) {
    const c = comptesImmobilisation(i.category).immo;
    const x = lignes.get(c) ?? { compte: c, brutDebut: 0, acquisitions: 0, sorties: 0, brutFin: 0, amortDebut: 0, dotations: 0, reprises: 0, amortFin: 0 };
    const sortie = i.disposalDate && i.disposalDate <= fin ? i.disposalDate : null;
    if (sortie && sortie < debut) continue;
    const avant = i.purchaseDate < debut;
    if (avant) x.brutDebut += i.value; else if (i.purchaseDate <= fin) x.acquisitions += i.value; else continue;
    if (sortie) x.sorties += i.value;
    if (i.usefulLifeYears) {
      const plan = genererPlanAmortissement(versAmort(i));
      const annee = fin.getUTCFullYear();
      const cumulDebut = plan.lignes.filter((l) => l.annee < annee).at(-1)?.cumul ?? 0;
      x.amortDebut += cumulDebut;
      if (sortie) { const a = amortissementALaSortie(i, sortie); x.dotations += a.complementaire; x.reprises += a.total; }
      else x.dotations += plan.lignes.find((l) => l.annee === annee)?.dotation ?? 0;
    }
    lignes.set(c, x);
  }
  return [...lignes.values()].map((x) => ({ ...x, brutDebut: r2(x.brutDebut), acquisitions: r2(x.acquisitions), sorties: r2(x.sorties), brutFin: r2(x.brutDebut + x.acquisitions - x.sorties), amortDebut: r2(x.amortDebut), dotations: r2(x.dotations), reprises: r2(x.reprises), amortFin: r2(x.amortDebut + x.dotations - x.reprises) })).sort((a, b) => a.compte.localeCompare(b.compte));
}

/** Dépréciation des créances clients non lettrées selon leur ancienneté (taux par tranche, base hors taxes). */
export function depreciationsClients(creances: { tiersId: string; nom: string; compte: string; montantTTC: number; jours: number }[], tranches: { jours: number; taux: number }[], tauxTVA: number, comptes: Partial<ComptesDossier> = {}) {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const t = [...tranches].sort((a, b) => b.jours - a.jours);
  const detail = creances.map((c) => {
    const taux = t.find((x) => c.jours >= x.jours)?.taux ?? 0;
    const ht = r2(c.montantTTC / (1 + tauxTVA / 100));
    return { ...c, taux, baseHT: ht, depreciation: r2((ht * taux) / 100) };
  }).filter((c) => c.depreciation > 0);
  const total = r2(detail.reduce((s, d) => s + d.depreciation, 0));
  const lignes: Ligne[] = detail.length ? [
    ...detail.flatMap((d) => [{ compte: k.clientsDouteux, tiersId: d.tiersId, libelle: `Créance douteuse ${d.nom}`, debit: r2(d.montantTTC), credit: 0 }, { compte: d.compte, tiersId: d.tiersId, libelle: `Reclassement créance douteuse ${d.nom}`, debit: 0, credit: r2(d.montantTTC) }]),
    { compte: k.dotationDepreciationClients, libelle: "Dépréciation des créances douteuses", debit: total, credit: 0 },
    { compte: k.depreciationClients, libelle: "Dépréciation des créances douteuses", debit: 0, credit: total },
  ] : [];
  return { detail, total, lignes };
}
