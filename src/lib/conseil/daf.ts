// Direction financière à temps partagé : pack de reporting mensuel (réel cumulé, budget, N-1, écarts, indicateurs).

export type Agregat = { compte: string; debit: number; credit: number };
export type BudgetLigne = { compte: string; mensuel: number[] };

/** Rubriques du compte de résultat de gestion. Signe : produits positifs, charges positives. */
export const RUBRIQUES = [
  { cle: "CA", libelle: "Chiffre d'affaires", sens: "PRODUIT", prefixes: ["70"] },
  { cle: "AUTRES_PRODUITS", libelle: "Autres produits d'exploitation", sens: "PRODUIT", prefixes: ["71", "72", "73", "75", "78"] },
  { cle: "ACHATS", libelle: "Achats consommés", sens: "CHARGE", prefixes: ["60"] },
  { cle: "EXTERNES", libelle: "Services extérieurs et transports", sens: "CHARGE", prefixes: ["61", "62", "63"] },
  { cle: "IMPOTS", libelle: "Impôts et taxes", sens: "CHARGE", prefixes: ["64"] },
  { cle: "AUTRES_CHARGES", libelle: "Autres charges", sens: "CHARGE", prefixes: ["65"] },
  { cle: "PERSONNEL", libelle: "Charges de personnel", sens: "CHARGE", prefixes: ["66"] },
  { cle: "DOTATIONS", libelle: "Dotations aux amortissements et provisions", sens: "CHARGE", prefixes: ["68", "69"] },
  { cle: "FINANCIER", libelle: "Résultat financier", sens: "PRODUIT", prefixes: ["77", "67"] },
  { cle: "HAO", libelle: "Résultat hors activités ordinaires", sens: "PRODUIT", prefixes: ["8"] },
] as const;
export type Rubrique = (typeof RUBRIQUES)[number]["cle"];

const exclure = (c: string) => c.startsWith("89") || c.startsWith("695");
function montant(lignes: Agregat[], r: (typeof RUBRIQUES)[number]) {
  const s = lignes.filter((l) => r.prefixes.some((p) => l.compte.startsWith(p)) && !exclure(l.compte)).reduce((t, l) => t + l.credit - l.debit, 0);
  return Math.round(r.sens === "PRODUIT" ? s : -s);
}
function budgetCumul(budgets: BudgetLigne[], r: (typeof RUBRIQUES)[number], mois: number) {
  const s = budgets.filter((b) => r.prefixes.some((p) => b.compte.startsWith(p))).reduce((t, b) => t + b.mensuel.slice(0, mois).reduce((a, v) => a + (Number(v) || 0), 0), 0);
  // Les budgets sont saisis en montants positifs par compte ; le résultat financier et HAO : produits moins charges.
  if (r.cle === "FINANCIER") return Math.round(budgets.filter((b) => b.compte.startsWith("77")).reduce((t, b) => t + b.mensuel.slice(0, mois).reduce((a, v) => a + (Number(v) || 0), 0), 0) - budgets.filter((b) => b.compte.startsWith("67")).reduce((t, b) => t + b.mensuel.slice(0, mois).reduce((a, v) => a + (Number(v) || 0), 0), 0));
  return Math.round(s);
}

export function packMensuel(o: { cumulN: Agregat[]; cumulN1: Agregat[]; moisCourant: Agregat[]; bilan: Agregat[]; budgets: BudgetLigne[]; mois: number; joursEcoules: number }) {
  const lignes = RUBRIQUES.map((r) => {
    const reel = montant(o.cumulN, r), n1 = o.cumulN1.length ? montant(o.cumulN1, r) : null, budget = o.budgets.length ? budgetCumul(o.budgets, r, o.mois) : null;
    const ecart = budget !== null ? reel - budget : null;
    const defavorable = ecart !== null && (r.sens === "PRODUIT" ? ecart < 0 : ecart > 0);
    return { cle: r.cle, libelle: r.libelle, sens: r.sens, mois: montant(o.moisCourant, r), reel, budget, n1, ecart, ecartPct: budget ? Math.round(((reel - budget) / Math.abs(budget)) * 100) : null, defavorable, aCommenter: ecart !== null && budget !== null && Math.abs(ecart) >= Math.max(0.1 * Math.abs(budget), 1) && defavorable };
  });
  const v = (k: Rubrique, champ: "reel" | "budget" | "n1" = "reel") => lignes.find((l) => l.cle === k)?.[champ] ?? 0;
  const resultat = (champ: "reel" | "budget" | "n1") => (["CA", "AUTRES_PRODUITS", "FINANCIER", "HAO"] as Rubrique[]).reduce((s, k) => s + (v(k, champ) ?? 0), 0) - (["ACHATS", "EXTERNES", "IMPOTS", "AUTRES_CHARGES", "PERSONNEL", "DOTATIONS"] as Rubrique[]).reduce((s, k) => s + (v(k, champ) ?? 0), 0);
  const ca = v("CA") ?? 0;
  const ebe = ca + (v("AUTRES_PRODUITS") ?? 0) - (v("ACHATS") ?? 0) - (v("EXTERNES") ?? 0) - (v("IMPOTS") ?? 0) - (v("AUTRES_CHARGES") ?? 0) - (v("PERSONNEL") ?? 0);
  const sb = (f: (c: string) => boolean) => o.bilan.filter((l) => f(l.compte)).reduce((t, l) => t + l.debit - l.credit, 0);
  const tresorerie = Math.round(sb((c) => c.startsWith("5") && !c.startsWith("56")) - Math.max(0, -sb((c) => c.startsWith("56"))));
  const clients = Math.round(sb((c) => c.startsWith("41")));
  const fournisseurs = Math.round(-sb((c) => c.startsWith("40")));
  const achatsTTC = (v("ACHATS") ?? 0) + (v("EXTERNES") ?? 0);
  return {
    lignes,
    resultat: { reel: Math.round(resultat("reel")), budget: o.budgets.length ? Math.round(resultat("budget")) : null, n1: o.cumulN1.length ? Math.round(resultat("n1")) : null },
    indicateurs: {
      ebe: Math.round(ebe), margeEbe: ca ? Math.round((ebe / ca) * 1000) / 10 : null,
      margeBrute: ca ? Math.round(((ca - (v("ACHATS") ?? 0)) / ca) * 1000) / 10 : null,
      tresorerie, clients, fournisseurs,
      dso: ca > 0 && o.joursEcoules ? Math.round((clients / ca) * o.joursEcoules) : null,
      dpo: achatsTTC > 0 && o.joursEcoules ? Math.round((fournisseurs / achatsTTC) * o.joursEcoules) : null,
      poidsPersonnel: ca ? Math.round(((v("PERSONNEL") ?? 0) / ca) * 1000) / 10 : null,
    },
    aCommenter: lignes.filter((l) => l.aCommenter).map((l) => l.cle),
  };
}
