// Écritures produites à partir des autres modules (immobilisations, paie, stocks, honoraires).
// Chacune part en brouillon dans le journal : l'expert la revoit avant validation.
import { genererPlanAmortissement, type MethodeAmortissement } from "@/lib/amortissement";
import type { Ligne } from "./journal";
import { COMPTES_PAR_DEFAUT, type ComptesDossier } from "./parametres";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Compte d'amortissement (28x) et compte d'immobilisation (2x) d'après la catégorie libre de l'immobilisation. */
export function comptesImmobilisation(categorie: string): { immo: string; amort: string } {
  const c = categorie.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/logiciel|licence|site/.test(c)) return { immo: "213000", amort: "281300" };
  if (/batiment|construction|local|immeuble/.test(c)) return { immo: "231000", amort: "283100" };
  if (/agencement|installation|amenagement/.test(c)) return { immo: "234000", amort: "283400" };
  if (/transport|vehicule|voiture|camion|moto/.test(c)) return { immo: "245000", amort: "284500" };
  if (/informatique|ordinateur|bureau|mobilier/.test(c)) return { immo: "244000", amort: "284400" };
  return { immo: "241000", amort: "284100" }; // matériel et outillage
}

export type ImmoSource = { id: string; code: string; label: string; category: string; value: number; purchaseDate: Date; serviceDate: Date | null; usefulLifeYears: number | null; residualValue: number; depreciationMethod: string; status: string };

/** Dotations aux amortissements de l'exercice (6813 / 28x), regroupées par compte d'amortissement. */
export function ecritureDotations(immos: ImmoSource[], exercice: number, comptes: Partial<ComptesDossier> = {}) {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const parCompte = new Map<string, number>();
  const detail: { code: string; label: string; dotation: number; compte: string }[] = [];
  const anomalies: string[] = [];
  for (const i of immos) {
    if (i.status === "DISPOSED") continue;
    if (!i.usefulLifeYears) { anomalies.push(`${i.code} ${i.label} : durée d'utilité manquante.`); continue; }
    const plan = genererPlanAmortissement({ valeurOrigine: i.value, dureeAnnees: i.usefulLifeYears, methode: (i.depreciationMethod as MethodeAmortissement) || "LINEAIRE", valeurResiduelle: i.residualValue, dateMiseEnService: i.serviceDate ?? i.purchaseDate });
    anomalies.push(...plan.anomalies.map((a) => `${i.code} : ${a}`));
    const dot = plan.lignes.find((l) => l.annee === exercice)?.dotation ?? 0;
    if (!dot) continue;
    const { amort } = comptesImmobilisation(i.category);
    parCompte.set(amort, r2((parCompte.get(amort) ?? 0) + dot));
    detail.push({ code: i.code, label: i.label, dotation: dot, compte: amort });
  }
  const total = r2([...parCompte.values()].reduce((a, b) => a + b, 0));
  const lignes: Ligne[] = total ? [{ compte: k.dotations, libelle: `Dotations aux amortissements ${exercice}`, debit: total, credit: 0 }, ...[...parCompte.entries()].map(([compte, m]) => ({ compte, libelle: `Amortissements ${exercice}`, debit: 0, credit: m }))] : [];
  return { lignes, total, detail, anomalies };
}

export type BulletinSource = { grossSalary: number; netSalary: number; taxes: number; employeeSocials: number; employerSocials: number };

/** Écriture de salaires d'une période : 661 brut, 664 charges patronales / 422 net, 431 organismes sociaux, 447 retenues fiscales. */
export function ecriturePaie(bulletins: BulletinSource[], periode: string, comptes: Partial<ComptesDossier> = {}) {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  const s = bulletins.reduce((a, b) => ({ brut: a.brut + b.grossSalary, net: a.net + b.netSalary, impots: a.impots + b.taxes, salariales: a.salariales + b.employeeSocials, patronales: a.patronales + b.employerSocials }), { brut: 0, net: 0, impots: 0, salariales: 0, patronales: 0 });
  const netCalcule = r2(s.brut - s.salariales - s.impots);
  const ecartNet = r2(s.net - netCalcule);
  const lib = `Salaires ${periode}`;
  const lignes: Ligne[] = [
    { compte: k.salaires, libelle: lib, debit: r2(s.brut), credit: 0 },
    ...(s.patronales ? [{ compte: k.chargesSociales, libelle: `Charges sociales ${periode}`, debit: r2(s.patronales), credit: 0 }] : []),
    { compte: k.personnel, libelle: `Net à payer ${periode}`, debit: 0, credit: netCalcule },
    ...(s.salariales + s.patronales ? [{ compte: k.organismesSociaux, libelle: `Cotisations sociales ${periode}`, debit: 0, credit: r2(s.salariales + s.patronales) }] : []),
    ...(s.impots ? [{ compte: k.impotsSalaires, libelle: `Retenues fiscales sur salaires ${periode}`, debit: 0, credit: r2(s.impots) }] : []),
  ].filter((l) => l.debit || l.credit);
  return { lignes, totaux: { ...s, netCalcule }, avertissement: ecartNet ? `Le net des bulletins (${s.net.toLocaleString("fr-FR")}) diffère du brut moins les retenues (${netCalcule.toLocaleString("fr-FR")}) de ${ecartNet.toLocaleString("fr-FR")} : indemnités non soumises ou acomptes à passer à part.` : null };
}

/** Variation des stocks de clôture : annulation du stock initial, constatation du stock final (31x/6031, 32x/6032, 36x/736). */
export function ecritureVariationStocks(initial: Record<string, number>, final: Record<string, number>, dateLib: string) {
  const variation = (c: string) => (c.startsWith("31") ? "603100" : c.startsWith("32") || c.startsWith("33") ? "603200" : "736000");
  const lignes: Ligne[] = [];
  for (const compte of new Set([...Object.keys(initial), ...Object.keys(final)])) {
    const si = r2(initial[compte] ?? 0), sf = r2(final[compte] ?? 0);
    const v = variation(compte);
    if (si) lignes.push({ compte: v, libelle: `Annulation stock initial ${compte}`, debit: si, credit: 0 }, { compte, libelle: `Annulation stock initial`, debit: 0, credit: si });
    if (sf) lignes.push({ compte, libelle: `Stock final au ${dateLib}`, debit: sf, credit: 0 }, { compte: v, libelle: `Stock final ${compte}`, debit: 0, credit: sf });
  }
  return lignes;
}

/** Facture d'honoraires du cabinet dans son propre dossier : 411 (tiers) / 706 prestations / 4431 TVA. */
export function ecritureHonoraires(f: { invoiceNumber: string; subtotal: number; taxAmount: number; total: number }, tiers: { id: string; compteCollectif: string }, echeance: Date, comptes: Partial<ComptesDossier> = {}): Ligne[] {
  const k = { ...COMPTES_PAR_DEFAUT, ...comptes };
  return [
    { compte: tiers.compteCollectif, tiersId: tiers.id, echeance, libelle: `Facture ${f.invoiceNumber}`, debit: r2(f.total), credit: 0 },
    { compte: k.honoraires, libelle: `Honoraires ${f.invoiceNumber}`, debit: 0, credit: r2(f.subtotal) },
    ...(f.taxAmount ? [{ compte: k.tvaCollectee, libelle: `TVA ${f.invoiceNumber}`, debit: 0, credit: r2(f.taxAmount) }] : []),
  ].map((l) => ({ ...l, credit: l.credit || 0 }))
   .filter((l) => l.debit || l.credit)
   .map((l, i, a) => (i === 1 && Math.round((a.reduce((s, x) => s + x.debit - x.credit, 0)) * 100) !== 0 ? { ...l, credit: r2(l.credit + a.reduce((s, x) => s + x.debit - x.credit, 0)) } : l));
}
