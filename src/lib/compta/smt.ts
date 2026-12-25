// Système minimal de trésorerie (SMT) du SYSCOHADA pour les très petites entités :
// saisie des recettes et des dépenses par rubrique, état des recettes et des dépenses, résultat de l'exercice.
// Rubriques et présentation par défaut à faire valider par un praticien.
import type { Ligne } from "./journal";

export type Rubrique = { code: string; libelle: string; sens: "RECETTE" | "DEPENSE"; compte: string; exploitation: boolean };
export const RUBRIQUES_SMT: Rubrique[] = [
  { code: "VENTES_MARCH", libelle: "Ventes de marchandises", sens: "RECETTE", compte: "701100", exploitation: true },
  { code: "VENTES_PROD", libelle: "Ventes de produits fabriqués", sens: "RECETTE", compte: "702100", exploitation: true },
  { code: "SERVICES", libelle: "Travaux et services vendus", sens: "RECETTE", compte: "706100", exploitation: true },
  { code: "AUTRES_REC", libelle: "Autres recettes d'exploitation", sens: "RECETTE", compte: "758100", exploitation: true },
  { code: "APPORTS", libelle: "Apports de l'exploitant", sens: "RECETTE", compte: "104100", exploitation: false },
  { code: "EMPRUNTS", libelle: "Emprunts reçus", sens: "RECETTE", compte: "162100", exploitation: false },
  { code: "ACHATS_MARCH", libelle: "Achats de marchandises", sens: "DEPENSE", compte: "601100", exploitation: true },
  { code: "ACHATS_MAT", libelle: "Achats de matières et fournitures", sens: "DEPENSE", compte: "602100", exploitation: true },
  { code: "EAU_ENERGIE", libelle: "Eau, électricité, carburant", sens: "DEPENSE", compte: "605100", exploitation: true },
  { code: "TRANSPORT", libelle: "Transports", sens: "DEPENSE", compte: "618100", exploitation: true },
  { code: "LOYERS", libelle: "Loyers", sens: "DEPENSE", compte: "622100", exploitation: true },
  { code: "TELECOM", libelle: "Téléphone et internet", sens: "DEPENSE", compte: "628100", exploitation: true },
  { code: "AUTRES_SERV", libelle: "Entretien, honoraires et autres services", sens: "DEPENSE", compte: "632100", exploitation: true },
  { code: "IMPOTS", libelle: "Impôts et taxes", sens: "DEPENSE", compte: "641100", exploitation: true },
  { code: "SALAIRES", libelle: "Salaires et charges sociales", sens: "DEPENSE", compte: "661100", exploitation: true },
  { code: "FRAIS_FIN", libelle: "Frais bancaires et intérêts", sens: "DEPENSE", compte: "631100", exploitation: true },
  { code: "AUTRES_DEP", libelle: "Autres dépenses d'exploitation", sens: "DEPENSE", compte: "658100", exploitation: true },
  { code: "INVEST", libelle: "Achats de matériel (investissements)", sens: "DEPENSE", compte: "244100", exploitation: false },
  { code: "REMB_EMPRUNT", libelle: "Remboursements d'emprunts", sens: "DEPENSE", compte: "162100", exploitation: false },
  { code: "PRELEVEMENTS", libelle: "Prélèvements de l'exploitant", sens: "DEPENSE", compte: "104100", exploitation: false },
];
export const MOYENS_SMT: Record<string, { compte: string; journal: string; libelle: string }> = {
  CAISSE: { compte: "571100", journal: "CA", libelle: "Caisse" },
  BANQUE: { compte: "521100", journal: "BQ", libelle: "Banque" },
  MOBILE: { compte: "552100", journal: "BQ", libelle: "Mobile money" },
};

export function lignesSMT(rubrique: Rubrique, moyen: string, montant: number, libelle: string): Ligne[] {
  const m = MOYENS_SMT[moyen] ?? MOYENS_SMT.CAISSE;
  return rubrique.sens === "RECETTE"
    ? [{ compte: m.compte, libelle, debit: montant, credit: 0 }, { compte: rubrique.compte, libelle, debit: 0, credit: montant }]
    : [{ compte: rubrique.compte, libelle, debit: montant, credit: 0 }, { compte: m.compte, libelle, debit: 0, credit: montant }];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** État des recettes et des dépenses : par rubrique (d'après le compte de contrepartie de la trésorerie), soldes de trésorerie et résultat.
 *  Résultat = recettes d'exploitation − dépenses d'exploitation + variation des créances − variation des dettes. */
export function etatSMT(lignes: { ecritureId: string; compte: string; debit: number; credit: number }[], ouverture: number, creances: { debut: number; fin: number }, dettes: { debut: number; fin: number }) {
  const parEcriture = new Map<string, typeof lignes>();
  for (const l of lignes) { const _l = parEcriture.get(l.ecritureId); if (_l) _l.push(l); else parEcriture.set(l.ecritureId, [l]); };
  const montants = new Map<string, number>(RUBRIQUES_SMT.map((r) => [r.code, 0]));
  let autres = 0;
  for (const ls of parEcriture.values()) {
    const treso = ls.filter((l) => /^5[2-7]/.test(l.compte));
    if (!treso.length || treso.length === ls.length) continue;
    for (const l of ls.filter((x) => !/^5[2-7]/.test(x.compte))) {
      const recette = l.credit > 0;
      const rub = RUBRIQUES_SMT.find((r) => r.sens === (recette ? "RECETTE" : "DEPENSE") && l.compte.startsWith(r.compte.slice(0, 3)))
        ?? RUBRIQUES_SMT.find((r) => r.sens === (recette ? "RECETTE" : "DEPENSE") && r.exploitation && l.compte[0] === r.compte[0]);
      const v = recette ? l.credit - l.debit : l.debit - l.credit;
      if (rub) montants.set(rub.code, (montants.get(rub.code) ?? 0) + v); else autres += recette ? v : -v;
    }
  }
  const lignesEtat = RUBRIQUES_SMT.map((r) => ({ ...r, montant: r2(montants.get(r.code) ?? 0) }));
  const tot = (f: (r: Rubrique) => boolean) => r2(lignesEtat.filter(f).reduce((s, r) => s + r.montant, 0));
  const recettesExploitation = tot((r) => r.sens === "RECETTE" && r.exploitation), depensesExploitation = tot((r) => r.sens === "DEPENSE" && r.exploitation);
  const recettes = tot((r) => r.sens === "RECETTE"), depenses = tot((r) => r.sens === "DEPENSE");
  const resultat = r2(recettesExploitation - depensesExploitation + (creances.fin - creances.debut) - (dettes.fin - dettes.debut));
  return { lignes: lignesEtat, recettes, depenses, recettesExploitation, depensesExploitation, nonClasse: r2(autres), tresorerieOuverture: r2(ouverture), tresorerieCloture: r2(ouverture + recettes - depenses + autres), variationCreances: r2(creances.fin - creances.debut), variationDettes: r2(dettes.fin - dettes.debut), resultat };
}
