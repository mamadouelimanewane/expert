// Dossier de révision électronique : cycles, comptes de chaque cycle, soldes N et N-1, et règles des visas.
import { intituleCompte } from "./plan";

export const CYCLES: { code: string; libelle: string; comptes: RegExp; objectifs: string }[] = [
  { code: "TRESORERIE", libelle: "Trésorerie", comptes: /^5/, objectifs: "Existence et exhaustivité des disponibilités : rapprochements bancaires, procès-verbal de caisse, confirmation des soldes." },
  { code: "CLIENTS", libelle: "Clients et ventes", comptes: /^(41|70|71|72|73|75)/, objectifs: "Réalité du chiffre d'affaires, séparation des exercices, recouvrabilité des créances, dépréciations." },
  { code: "FOURNISSEURS", libelle: "Fournisseurs et achats", comptes: /^(40|60|61|62|63)/, objectifs: "Exhaustivité des dettes, factures non parvenues, séparation des exercices, justification des charges." },
  { code: "PERSONNEL", libelle: "Personnel et organismes sociaux", comptes: /^(42|43|66)/, objectifs: "Concordance paie-comptabilité, déclarations sociales, provisions pour congés et indemnités." },
  { code: "ETAT", libelle: "État et fiscalité", comptes: /^(44|64|89)/, objectifs: "Cadrage de la TVA, impôts et taxes, calcul de l'impôt sur le résultat, retenues à la source." },
  { code: "IMMOBILISATIONS", libelle: "Immobilisations", comptes: /^(2|68|81|82)/, objectifs: "Existence, propriété, valorisation, plans d'amortissement, cessions." },
  { code: "STOCKS", libelle: "Stocks", comptes: /^(3|603|73)/, objectifs: "Inventaire physique, valorisation, dépréciations, variation des stocks." },
  { code: "CAPITAUX", libelle: "Capitaux propres et emprunts", comptes: /^1/, objectifs: "Concordance avec les statuts et procès-verbaux, affectation du résultat, échéanciers d'emprunts." },
  { code: "AUTRES", libelle: "Autres créances et dettes", comptes: /^(45|46|47|48|49)/, objectifs: "Justification des comptes d'associés, d'attente et de régularisation." },
];

export type SoldeCompte = { compte: string; intitule: string; n: number; n1: number; variation: number; pct: number | null };
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Soldes par compte (3 chiffres) d'un cycle, exercice N contre N-1, signe débiteur positif. */
export function soldesCycle(n: { compte: string; debit: number; credit: number }[], n1: { compte: string; debit: number; credit: number }[], cycle: string): SoldeCompte[] {
  const re = CYCLES.find((c) => c.code === cycle)?.comptes;
  if (!re) return [];
  const m = new Map<string, { n: number; n1: number }>();
  for (const [lst, cle] of [[n, "n"], [n1, "n1"]] as const) for (const l of lst) {
    if (!re.test(l.compte)) continue;
    const c = l.compte.slice(0, 3); const x = m.get(c) ?? { n: 0, n1: 0 };
    x[cle] += l.debit - l.credit; m.set(c, x);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([compte, x]) => ({ compte, intitule: intituleCompte(compte), n: r2(x.n), n1: r2(x.n1), variation: r2(x.n - x.n1), pct: x.n1 ? Math.round(((x.n - x.n1) / Math.abs(x.n1)) * 100) : null }));
}

export type Statut = "A_PREPARER" | "PREPARE" | "REVU" | "VALIDE";
/** Visa demandé : qui peut le donner, à partir de quel statut. Renvoie l'erreur éventuelle. */
export function controlerVisa(f: { statut: Statut; prepareParId: string | null; reviseParId: string | null }, visa: "PREPARE" | "REVU" | "VALIDE" | "ROUVRIR", u: { id: string; role: string }): string | null {
  const expert = u.role === "ADMIN" || u.role === "EXPERT";
  if (visa === "PREPARE") return f.statut === "A_PREPARER" ? null : "Feuille déjà préparée.";
  if (visa === "REVU") {
    if (f.statut !== "PREPARE") return "La revue suit la préparation.";
    if (!expert && u.role !== "COLLABORATOR") return "Revue réservée aux collaborateurs confirmés, experts et administrateurs.";
    if (f.prepareParId === u.id) return "La revue est faite par une autre personne que le préparateur.";
    return null;
  }
  if (visa === "VALIDE") {
    if (f.statut !== "REVU") return "La validation suit la revue.";
    if (!expert) return "Validation réservée à l'expert-comptable ou à l'administrateur.";
    return null;
  }
  if (f.statut === "A_PREPARER") return "Feuille non commencée.";
  return f.statut === "VALIDE" && u.role !== "ADMIN" ? "Seul un administrateur rouvre une feuille validée." : null;
}
