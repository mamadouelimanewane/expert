// Situation intermédiaire : compte de résultat et bilan synthétiques à fin de mois, comparés à la même période N-1 et au budget.
type Agr = { compte: string; debit: number; credit: number };
const r = (n: number) => Math.round(n);

export function compteResultatSynthetique(l: Agr[]) {
  const sd = (...re: RegExp[]) => l.filter((x) => re.some((e) => e.test(x.compte))).reduce((s, x) => s + x.debit - x.credit, 0);
  const sc = (...re: RegExp[]) => -sd(...re);
  const chiffreAffaires = sc(/^70/);
  const autresProduits = sc(/^7[1-5]/, /^78/, /^79/);
  const achatsConsommes = sd(/^60/);
  const servicesExterieurs = sd(/^6[1-3]/);
  const impotsTaxes = sd(/^64/);
  const autresCharges = sd(/^65/);
  const personnel = sd(/^66/);
  const dotations = sd(/^68/, /^69/);
  const resultatFinancier = sc(/^77/) - sd(/^67/);
  const resultatHAO = sc(/^8[2468]/) - sd(/^8[135]/);
  const impot = sd(/^89/);
  const resultat = chiffreAffaires + autresProduits - achatsConsommes - servicesExterieurs - impotsTaxes - autresCharges - personnel - dotations + resultatFinancier + resultatHAO - impot;
  return { chiffreAffaires: r(chiffreAffaires), autresProduits: r(autresProduits), achatsConsommes: r(achatsConsommes), servicesExterieurs: r(servicesExterieurs), impotsTaxes: r(impotsTaxes), autresCharges: r(autresCharges), personnel: r(personnel), dotations: r(dotations), resultatFinancier: r(resultatFinancier), resultatHAO: r(resultatHAO), impot: r(impot), resultat: r(resultat) };
}

/** Bilan synthétique (soldes cumulés depuis l'origine, à-nouveaux compris). Le résultat de la période est intégré aux capitaux propres. */
export function bilanSynthetique(l: Agr[]) {
  const s = (re: RegExp) => l.filter((x) => re.test(x.compte)).reduce((t, x) => t + x.debit - x.credit, 0);
  const solde = (re: RegExp, sens: "D" | "C") => l.filter((x) => re.test(x.compte)).reduce((t, x) => { const v = x.debit - x.credit; return t + (sens === "D" ? Math.max(0, v) : Math.max(0, -v)); }, 0);
  const immobilisations = s(/^2/);
  const stocks = s(/^3/);
  const creances = solde(/^4[0-7]/, "D");
  const tresorerieActif = solde(/^5/, "D");
  const resultatPeriode = -s(/^[6-8]/);
  const capitauxPropres = -s(/^1[0-5]/) + resultatPeriode;
  const dettesFinancieres = -s(/^1[6-9]/);
  const dettesCirculantes = solde(/^4[0-7]/, "C");
  const tresoreriePassif = solde(/^5/, "C");
  return { immobilisations: r(immobilisations), stocks: r(stocks), creances: r(creances), tresorerieActif: r(tresorerieActif), totalActif: r(immobilisations + stocks + creances + tresorerieActif), capitauxPropres: r(capitauxPropres), dettesFinancieres: r(dettesFinancieres), dettesCirculantes: r(dettesCirculantes), tresoreriePassif: r(tresoreriePassif), totalPassif: r(capitauxPropres + dettesFinancieres + dettesCirculantes + tresoreriePassif) };
}

export const LIBELLES_SITUATION: Record<string, string> = {
  chiffreAffaires: "Chiffre d'affaires", autresProduits: "Autres produits", achatsConsommes: "Achats consommés", servicesExterieurs: "Services extérieurs", impotsTaxes: "Impôts et taxes", autresCharges: "Autres charges", personnel: "Charges de personnel", dotations: "Dotations", resultatFinancier: "Résultat financier", resultatHAO: "Résultat hors activités ordinaires", impot: "Impôt sur le résultat", resultat: "Résultat",
  immobilisations: "Immobilisations nettes", stocks: "Stocks", creances: "Créances", tresorerieActif: "Trésorerie active", totalActif: "Total actif", capitauxPropres: "Capitaux propres (résultat compris)", dettesFinancieres: "Dettes financières", dettesCirculantes: "Dettes fournisseurs, fiscales et sociales", tresoreriePassif: "Trésorerie passive", totalPassif: "Total passif",
};
