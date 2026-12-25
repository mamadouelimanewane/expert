// Préparation des déclarations à partir du journal comptable validé.
// TVA du mois : mouvements du mois sur 443x (collectée) et 445x (déductible).
// IS de l'exercice : résultat comptable (classes 6 à 8) + réintégrations − déductions,
// puis barème et impôt minimum du simulateur (src/lib/tax-simulator.ts).
// Ce sont des projets de déclaration : l'expert les vérifie avant tout dépôt.
import { simulateCorporateTax, type PaysFiscal, type SecteurActivite } from "@/lib/tax-simulator";

type L = { compte: string; debit: number; credit: number };
const r = (n: number) => Math.round(n);

/**
 * TVA du mois. Options : prorata de déduction (%), régime des encaissements (la TVA collectée est celle comprise
 * dans les encaissements clients du mois), TVA retenue par les clients (imputée sur la TVA due).
 */
export function tvaDuMois(lignes: L[], creditAnterieur = 0, o: { prorata?: number; regime?: "DEBITS" | "ENCAISSEMENTS"; taux?: number; compteTvaRetenue?: string } = {}) {
  let collectee = 0, deductibleBiens = 0, deductibleImmo = 0, caHT = 0;
  for (const l of lignes) {
    if (l.compte.startsWith("443")) collectee += l.credit - l.debit;
    else if (l.compte.startsWith("4451")) deductibleImmo += l.debit - l.credit;
    else if (l.compte.startsWith("445")) deductibleBiens += l.debit - l.credit;
    else if (/^70[1-7]/.test(l.compte)) caHT += l.credit - l.debit;
  }
  const prorata = Math.min(100, Math.max(0, o.prorata ?? 100)) / 100;
  if (o.regime === "ENCAISSEMENTS") {
    const taux = o.taux ?? 18;
    const encaisse = lignes.filter((l) => /^41/.test(l.compte)).reduce((s, l) => s + l.credit, 0);
    collectee = (encaisse * taux) / (100 + taux);
  }
  const retenue = o.compteTvaRetenue ? lignes.filter((l) => l.compte.startsWith(o.compteTvaRetenue!.slice(0, 4))).reduce((s, l) => s + l.debit - l.credit, 0) : 0;
  const deductibleRetenu = (deductibleBiens + deductibleImmo) * prorata;
  const deductible = deductibleRetenu + Math.max(0, creditAnterieur) + Math.max(0, retenue);
  const solde = collectee - deductible;
  return { caHT: r(caHT), collectee: r(collectee), deductibleBiens: r(deductibleBiens), deductibleImmo: r(deductibleImmo), prorata: Math.round(prorata * 100), deductibleApresProrata: r(deductibleRetenu), tvaRetenueClients: r(Math.max(0, retenue)), regime: o.regime ?? "DEBITS", creditAnterieur: r(Math.max(0, creditAnterieur)), tvaDue: r(Math.max(0, solde)), creditAReporter: r(Math.max(0, -solde)) };
}

const PAYS: Record<string, PaysFiscal> = { SN: "sn", CI: "ci", CM: "cm", BJ: "bj" };

export function isDeLExercice(lignes: L[], p: { pays: string; secteur?: string | null; regime?: string | null; reintegrations?: number; deductions?: number; masseSalariale?: number }) {
  let produits = 0, charges = 0, caHT = 0;
  for (const l of lignes) {
    const c = l.compte[0];
    if (c === "7" || (c === "8" && ["2", "4", "6", "8"].includes(l.compte[1]))) produits += l.credit - l.debit;
    else if (c === "6" || (c === "8" && ["1", "3", "5", "7", "9"].includes(l.compte[1]))) charges += l.debit - l.credit;
    if (/^70[1-7]/.test(l.compte)) caHT += l.credit - l.debit;
  }
  const resultatComptable = r(produits - charges);
  const base = r(resultatComptable + (p.reintegrations ?? 0) - (p.deductions ?? 0));
  const pays = PAYS[(p.pays || "").toUpperCase()];
  if (!pays) return { resultatComptable, baseImposable: base, caHT: r(caHT), simulation: null, avertissement: `Barème non disponible pour le pays ${p.pays} : calcul de l'impôt à faire manuellement.` };
  const secteurs: SecteurActivite[] = ["services", "commerce", "industrie", "construction", "immobilier"];
  const secteur = (secteurs.find((s) => (p.secteur ?? "").toLowerCase().includes(s.slice(0, 5))) ?? "autre") as SecteurActivite;
  const simulation = simulateCorporateTax({ baseImposable: base, pays, regime: p.regime === "REEL_SIMPLIFIE" ? "simplifie" : "reel", secteur, chiffreAffaires: r(caHT), masseSalariale: p.masseSalariale });
  return { resultatComptable, baseImposable: base, caHT: r(caHT), simulation, avertissement: null };
}
