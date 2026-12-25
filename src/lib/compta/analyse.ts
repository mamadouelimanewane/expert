// Analyse financière depuis les soldes de comptes : soldes intermédiaires de gestion SYSCOHADA, ratios et commentaire.
type Agr = { compte: string; debit: number; credit: number };
const r = (n: number) => Math.round(n);

function sommes(lignes: Agr[]) {
  const sd = (...re: RegExp[]) => lignes.filter((l) => re.some((x) => x.test(l.compte))).reduce((s, l) => s + l.debit - l.credit, 0);
  const sc = (...re: RegExp[]) => -sd(...re);
  return { sd, sc };
}

export function soldesIntermediaires(lignes: Agr[]) {
  const { sd, sc } = sommes(lignes);
  const ventesMarchandises = sc(/^701/);
  const ca = sc(/^70[1-7]/);
  const margeCommerciale = ventesMarchandises - sd(/^601/, /^6031/);
  const production = sc(/^70[2-7]/, /^71/, /^72/, /^73/, /^75/);
  const consommations = sd(/^602/, /^6032/, /^604/, /^605/, /^608/, /^6033/, /^61/, /^62/, /^63/, /^64/, /^65/);
  const valeurAjoutee = margeCommerciale + production - consommations;
  const excedentBrut = valeurAjoutee - sd(/^66/);
  const resultatExploitation = excedentBrut + sc(/^781/, /^791/, /^798/, /^799/) - sd(/^681/, /^691/);
  const resultatFinancier = sc(/^77/, /^787/, /^797/) - sd(/^67/, /^697/);
  const resultatActivitesOrdinaires = resultatExploitation + resultatFinancier;
  const resultatHAO = sc(/^82/, /^84/, /^86/, /^88/) - sd(/^81/, /^83/, /^85/);
  const resultatNet = resultatActivitesOrdinaires + resultatHAO - sd(/^87/, /^89/);
  return { chiffreAffaires: r(ca), ventesMarchandises: r(ventesMarchandises), margeCommerciale: r(margeCommerciale), valeurAjoutee: r(valeurAjoutee), excedentBrut: r(excedentBrut), resultatExploitation: r(resultatExploitation), resultatFinancier: r(resultatFinancier), resultatActivitesOrdinaires: r(resultatActivitesOrdinaires), resultatHAO: r(resultatHAO), resultatNet: r(resultatNet) };
}

export function ratios(lignes: Agr[], tauxTVA = 18) {
  const { sd, sc } = sommes(lignes);
  const sig = soldesIntermediaires(lignes);
  const capitauxPropres = sc(/^1[0-5]/) + sig.resultatNet;
  const dettesFinancieres = sc(/^16/, /^17/);
  const actifImmobilise = sd(/^2[1-7]/) - sc(/^28/, /^29/);
  const stocks = sd(/^3[1-8]/) - sc(/^39/);
  const parCompte = (re: RegExp, sens: 1 | -1) => lignes.filter((l) => re.test(l.compte)).reduce((s, l) => s + Math.max(0, sens * (l.debit - l.credit)), 0);
  const creancesClients = parCompte(/^41/, 1) - sc(/^491/);
  const dettesFournisseurs = parCompte(/^40/, -1);
  const autresCreances = parCompte(/^4[2-8]/, 1), autresDettes = parCompte(/^4[2-8]/, -1);
  const tresorerie = sd(/^5/);
  const fondsRoulement = capitauxPropres + dettesFinancieres + sc(/^19/) - actifImmobilise;
  const besoinFondsRoulement = stocks + creancesClients + autresCreances - dettesFournisseurs - autresDettes;
  const achatsTTC = (sd(/^60/) - sd(/^603/) + sd(/^61/, /^62/, /^63/)) * (1 + tauxTVA / 100);
  const caTTC = sig.chiffreAffaires * (1 + tauxTVA / 100);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
  return {
    capitauxPropres: r(capitauxPropres), dettesFinancieres: r(dettesFinancieres), actifImmobilise: r(actifImmobilise), stocks: r(stocks), creancesClients: r(creancesClients), dettesFournisseurs: r(dettesFournisseurs),
    fondsRoulement: r(fondsRoulement), besoinFondsRoulement: r(besoinFondsRoulement), tresorerieNette: r(fondsRoulement - besoinFondsRoulement), tresorerieComptes: r(tresorerie),
    delaiClientsJours: caTTC > 0 ? Math.round((creancesClients / caTTC) * 360) : null, delaiFournisseursJours: achatsTTC > 0 ? Math.round((dettesFournisseurs / achatsTTC) * 360) : null,
    tauxMarge: pct(sig.margeCommerciale, sig.ventesMarchandises), tauxValeurAjoutee: pct(sig.valeurAjoutee, sig.chiffreAffaires), tauxEBE: pct(sig.excedentBrut, sig.chiffreAffaires),
    rentabiliteNette: pct(sig.resultatNet, sig.chiffreAffaires), rentabiliteCapitaux: pct(sig.resultatNet, capitauxPropres), endettement: capitauxPropres > 0 ? Math.round((dettesFinancieres / capitauxPropres) * 100) / 100 : null,
  };
}

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;
const evol = (n: number, p: number) => (p ? Math.round(((n - p) / Math.abs(p)) * 1000) / 10 : null);

/** Commentaire en phrases simples pour le rendez-vous client : évolutions, structure, points d'alerte. */
export function commentaireAnalyse(n: { sig: ReturnType<typeof soldesIntermediaires>; ratios: ReturnType<typeof ratios> }, p?: { sig: ReturnType<typeof soldesIntermediaires>; ratios: ReturnType<typeof ratios> } | null): string[] {
  const c: string[] = [];
  const e = p ? evol(n.sig.chiffreAffaires, p.sig.chiffreAffaires) : null;
  c.push(`Chiffre d'affaires de ${fcfa(n.sig.chiffreAffaires)}${e !== null ? `, ${e >= 0 ? "en hausse" : "en baisse"} de ${Math.abs(e)} % sur l'exercice précédent` : ""}.`);
  if (n.ratios.tauxValeurAjoutee !== null) c.push(`La valeur ajoutée représente ${n.ratios.tauxValeurAjoutee} % du chiffre d'affaires et l'excédent brut d'exploitation ${n.ratios.tauxEBE} %.`);
  c.push(n.sig.resultatNet >= 0 ? `L'exercice dégage un bénéfice de ${fcfa(n.sig.resultatNet)}.` : `L'exercice se solde par une perte de ${fcfa(-n.sig.resultatNet)}.`);
  if (p && p.sig.excedentBrut && Math.abs(evol(n.sig.excedentBrut, p.sig.excedentBrut) ?? 0) >= 15) c.push(`L'excédent brut d'exploitation varie fortement (${evol(n.sig.excedentBrut, p.sig.excedentBrut)} %) : à expliquer (prix, volumes, charges de personnel).`);
  if (n.ratios.fondsRoulement < 0) c.push("Le fonds de roulement est négatif : les immobilisations sont en partie financées par des dettes à court terme.");
  if (n.ratios.tresorerieComptes < 0) c.push("La trésorerie est négative : découvert à surveiller ou à consolider.");
  if (n.ratios.delaiClientsJours !== null && n.ratios.delaiClientsJours > 90) c.push(`Les clients paient en ${n.ratios.delaiClientsJours} jours en moyenne : relances et conditions de paiement à revoir.`);
  if (n.ratios.endettement !== null && n.ratios.endettement > 1) c.push(`L'endettement financier dépasse les capitaux propres (ratio ${n.ratios.endettement}).`);
  if (n.ratios.capitauxPropres < 0) c.push("Les capitaux propres sont négatifs : la situation juridique de la société est à examiner (capitaux propres inférieurs à la moitié du capital).");
  return c;
}
