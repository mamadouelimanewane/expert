// Budget de trésorerie sur 12 mois : point de départ tiré de l'exercice précédent (moyennes mensuelles),
// hypothèses modifiables, et comparaison au réalisé du mois. Prévision indicative, à ajuster avec le dirigeant.
export type Hypotheses = { tresorerieInitiale: number; croissancePct: number; delaiClientsJours: number; delaiFournisseursJours: number; tauxTVA: number; investissements: { mois: number; montant: number; libelle: string }[]; financements: { mois: number; montant: number; libelle: string }[]; remboursementsMensuels: number };
export type Base = { caMensuel: number; achatsMensuels: number; chargesExternesMensuelles: number; salairesMensuels: number; impotsMensuels: number };
const r = (n: number) => Math.round(n);

/** Moyennes mensuelles d'un exercice depuis les soldes de comptes (HT). */
export function baseDepuisSoldes(soldes: { compte: string; debit: number; credit: number }[], nbMois = 12): Base {
  const s = (re: RegExp) => soldes.filter((l) => re.test(l.compte)).reduce((t, l) => t + l.debit - l.credit, 0) / nbMois;
  return { caMensuel: r(-s(/^70/)), achatsMensuels: r(s(/^60/)), chargesExternesMensuelles: r(s(/^6[1-3]/) + s(/^65/)), salairesMensuels: r(s(/^66/)), impotsMensuels: r(s(/^64/)) };
}

/** Encaissements décalés du délai clients, décaissements d'achats décalés du délai fournisseurs (en mois entiers, TTC). */
export function budgetTresorerie(base: Base, h: Hypotheses, moisLibelles: string[]) {
  const decalage = (j: number) => Math.max(0, Math.round(j / 30));
  const ttc = 1 + h.tauxTVA / 100, dC = decalage(h.delaiClientsJours), dF = decalage(h.delaiFournisseursJours);
  const ca = moisLibelles.map((_, i) => base.caMensuel * Math.pow(1 + h.croissancePct / 100, (i + 1) / 12));
  const achats = ca.map((c) => (base.caMensuel ? (base.achatsMensuels * c) / base.caMensuel : base.achatsMensuels));
  let solde = h.tresorerieInitiale;
  return moisLibelles.map((mois, i) => {
    // Les ventes et achats des mois antérieurs au budget sont supposés au niveau de base.
    const encaissements = (i - dC >= 0 ? ca[i - dC] : base.caMensuel) * ttc;
    const achatsPayes = (i - dF >= 0 ? achats[i - dF] : base.achatsMensuels) * ttc;
    const tvaNette = (ca[i] - achats[i] - base.chargesExternesMensuelles) * (h.tauxTVA / 100);
    const autres = base.chargesExternesMensuelles * ttc + base.salairesMensuels + base.impotsMensuels + Math.max(0, tvaNette) + h.remboursementsMensuels;
    const invest = h.investissements.filter((x) => x.mois === i + 1).reduce((s, x) => s + x.montant, 0);
    const fin = h.financements.filter((x) => x.mois === i + 1).reduce((s, x) => s + x.montant, 0);
    const net = encaissements + fin - achatsPayes - autres - invest;
    solde += net;
    return { mois, encaissements: r(encaissements), financements: r(fin), achats: r(achatsPayes), autresDecaissements: r(autres), investissements: r(invest), flux: r(net), solde: r(solde) };
  });
}
