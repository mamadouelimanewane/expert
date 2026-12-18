// ─────────────────────────────────────────────────────────────────────────────
// Prévisions à trois états : compte de résultat, bilan et trésorerie, mois par
// mois sur 12 à 36 mois, reliés entre eux.
//
// Le point de départ (base) vient du grand livre du dossier ou est saisi par le
// collaborateur ; les hypothèses (croissance, embauches, investissements,
// emprunts, délais de paiement…) sont modifiables et enregistrées en
// scénarios. La trésorerie n'est jamais une hypothèse : elle découle du
// résultat, de la variation du besoin en fonds de roulement et des flux
// d'investissement et de financement. Le bilan s'équilibre donc par
// construction, ce que `equilibre` vérifie à chaque mois.
//
// Simplifications assumées (affichées à l'écran) : TVA neutre, impôt sur les
// sociétés provisionné au taux saisi et payé au 4e mois de l'année suivante, stocks
// constants sauf hypothèse contraire.
// ─────────────────────────────────────────────────────────────────────────────

export type Base = {
  /** Chiffre d'affaires annuel (70) */
  ca: number;
  /** Achats consommés annuels (60) */
  achats: number;
  /** Services extérieurs et autres charges (61, 62, 63, 65) */
  externes: number;
  /** Impôts et taxes (64) */
  impots: number;
  /** Charges de personnel (66) */
  personnel: number;
  /** Dotations aux amortissements (68) */
  dotations: number;
  /** Charges financières (67) */
  financieres: number;
  // Bilan d'ouverture
  immobilisationsNettes: number;
  stocks: number;
  creancesClients: number;
  tresorerie: number;
  capitauxPropres: number;
  emprunts: number;
  dettesFournisseurs: number;
};

export type Embauche = { mois: number; nombre: number; salaireMensuel: number };
export type Investissement = { mois: number; montant: number; dureeAnnees: number; libelle?: string };
export type Emprunt = { mois: number; montant: number; tauxAnnuel: number; dureeMois: number };
export type Apport = { mois: number; montant: number };

export type Hypotheses = {
  /** Mois de départ AAAA-MM (premier mois projeté) */
  debut: string;
  duree: 12 | 24 | 36;
  /** Croissance annuelle du chiffre d'affaires, en % */
  croissanceCA: number;
  /** Achats consommés en % du CA (vide = ratio historique) */
  tauxAchats: number | null;
  /** Variation annuelle des charges externes, en % */
  variationExternes: number;
  /** Augmentation générale des salaires, en % */
  augmentationSalaires: number;
  /** Charges sociales patronales sur les nouvelles embauches, en % du brut */
  chargesSociales: number;
  /** Délai de paiement moyen des clients, en jours */
  delaiClients: number;
  /** Délai de paiement moyen des fournisseurs, en jours */
  delaiFournisseurs: number;
  /** Taux d'impôt sur les sociétés, en % */
  tauxIS: number;
  /** Saisonnalité : 12 coefficients (moyenne 1) ; vide = CA linéaire */
  saisonnalite: number[] | null;
  embauches: Embauche[];
  investissements: Investissement[];
  emprunts: Emprunt[];
  apports: Apport[];
  dividendes: Apport[];
};

export type Mois = {
  mois: string;
  // Résultat
  ca: number; achats: number; externes: number; impots: number; personnel: number; dotations: number; financieres: number;
  resultatAvantImpot: number; is: number; resultatNet: number;
  // Trésorerie
  caf: number; variationBfr: number; fluxExploitation: number; investissements: number; empruntsRecus: number; remboursements: number; apports: number; dividendes: number; variationTresorerie: number;
  // Bilan de fin de mois
  immobilisationsNettes: number; stocks: number; creancesClients: number; tresorerie: number;
  capitauxPropres: number; empruntsRestants: number; dettesFournisseurs: number; dettesFiscales: number; autresNets: number;
  totalActif: number; totalPassif: number; equilibre: boolean;
};

export type Synthese = {
  caTotal: number; resultatNet: number; tresorerieMin: number; moisTresorerieMin: string; tresorerieFin: number;
  moisDecouvert: string | null; margeNette: number; besoinFinancement: number;
};

export const HYPOTHESES_PAR_DEFAUT: Omit<Hypotheses, "debut"> = {
  duree: 12, croissanceCA: 5, tauxAchats: null, variationExternes: 3, augmentationSalaires: 0, chargesSociales: 20,
  delaiClients: 45, delaiFournisseurs: 30, tauxIS: 30, saisonnalite: null,
  embauches: [], investissements: [], emprunts: [], apports: [], dividendes: [],
};

const r2 = (n: number) => Math.round(n);

export function ajouterMois(aaaamm: string, n: number): string {
  const [a, m] = aaaamm.split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

/** Mensualité constante d'un emprunt (capital + intérêts). */
export function mensualite(montant: number, tauxAnnuel: number, dureeMois: number): number {
  const i = tauxAnnuel / 100 / 12;
  if (dureeMois <= 0) return montant;
  return i === 0 ? montant / dureeMois : (montant * i) / (1 - Math.pow(1 + i, -dureeMois));
}

/** Calcul des trois états. Les mois sont numérotés de 1 à `duree`. */
export function projeter(base: Base, h: Hypotheses): { mois: Mois[]; synthese: Synthese } {
  const ratioAchats = h.tauxAchats !== null ? h.tauxAchats / 100 : base.ca > 0 ? base.achats / base.ca : 0;
  const saison = h.saisonnalite && h.saisonnalite.length === 12 ? normaliserSaison(h.saisonnalite) : null;
  const moisDebut = Number(h.debut.slice(5, 7));

  // Le bilan d'ouverture saisi n'est pas forcément équilibré : l'écart est
  // porté par « autres éléments nets » et reste constant.
  const actif0 = base.immobilisationsNettes + base.stocks + base.creancesClients + base.tresorerie;
  const passif0 = base.capitauxPropres + base.emprunts + base.dettesFournisseurs;
  const autresNets = actif0 - passif0;

  let immo = base.immobilisationsNettes;
  let tresorerie = base.tresorerie;
  let capitaux = base.capitauxPropres;
  let creances = base.creancesClients;
  let fournisseurs = base.dettesFournisseurs;
  const stocks = base.stocks;
  let dettesFiscales = 0;
  let cumulRAI = 0, cumulIS = 0;
  const isParAnnee: number[] = [];
  // Emprunt existant : amorti linéairement sur 5 ans faute de tableau.
  let empruntExistant = base.emprunts;
  const remboursementExistant = base.emprunts / 60;
  const empruntsNouveaux = h.emprunts.filter((e) => e.montant > 0).map((e) => ({ ...e, restant: 0, mensualite: mensualite(e.montant, e.tauxAnnuel, e.dureeMois), recu: false }));
  const resultat: Mois[] = [];

  for (let n = 1; n <= h.duree; n++) {
    const libelle = ajouterMois(h.debut, n - 1);
    const annee = Math.floor((n - 1) / 12) + 1;
    const coefSaison = saison ? saison[(moisDebut - 1 + n - 1) % 12] : 1;
    const croissance = Math.pow(1 + h.croissanceCA / 100, annee);
    const ca = (base.ca / 12) * croissance * coefSaison;
    const achats = ca * ratioAchats;
    const externes = (base.externes / 12) * Math.pow(1 + h.variationExternes / 100, annee);
    const impots = (base.impots / 12) * croissance;
    const masseNouvelle = h.embauches.filter((e) => e.mois <= n).reduce((s, e) => s + e.nombre * e.salaireMensuel * (1 + h.chargesSociales / 100), 0);
    const personnel = (base.personnel / 12) * Math.pow(1 + h.augmentationSalaires / 100, annee) + masseNouvelle;
    const dotNouvelles = h.investissements.filter((i) => i.mois <= n && i.dureeAnnees > 0).reduce((s, i) => s + i.montant / (i.dureeAnnees * 12), 0);
    const dotations = Math.min(base.dotations / 12, Math.max(0, immo)) + dotNouvelles;

    // Financement
    let empruntsRecus = 0, remboursements = 0, interets = (base.financieres / 12) * (base.emprunts > 0 ? Math.max(0, empruntExistant) / base.emprunts : 1);
    const remboursementBase = Math.min(remboursementExistant, Math.max(0, empruntExistant));
    remboursements += remboursementBase; empruntExistant -= remboursementBase;
    for (const e of empruntsNouveaux) {
      if (e.mois === n) { empruntsRecus += e.montant; e.restant = e.montant; e.recu = true; continue; }
      if (e.recu && e.restant > 0.5) {
        const int = e.restant * (e.tauxAnnuel / 100 / 12);
        const capital = Math.min(e.restant, e.mensualite - int);
        interets += int; remboursements += capital; e.restant -= capital;
      }
    }
    const financieres = interets;

    const rai = ca - achats - externes - impots - personnel - dotations - financieres;
    cumulRAI += rai;
    const isCumul = Math.max(0, cumulRAI) * (h.tauxIS / 100);
    const is = isCumul - cumulIS;
    cumulIS = isCumul;
    isParAnnee[annee] = (isParAnnee[annee] ?? 0) + is;
    // L'impôt d'une année est payé au 4e mois de l'année suivante.
    const paiementIS = n > 12 && (n - 1) % 12 === 3 ? Math.max(0, isParAnnee[annee - 1] ?? 0) : 0;
    const net = rai - is;

    // BFR : encours client et fournisseurs selon les délais (base 30 jours par mois).
    const nouvellesCreances = ca * (h.delaiClients / 30);
    const nouvellesDettes = (achats + externes) * (h.delaiFournisseurs / 30);
    // Lissage : les encours d'ouverture se résorbent sur le premier mois.
    // L'IS provisionné n'est pas décaissé ; son paiement l'année suivante l'est.
    const variationBfr = (nouvellesCreances - creances) - (nouvellesDettes - fournisseurs) - is + paiementIS;
    creances = nouvellesCreances; fournisseurs = nouvellesDettes; dettesFiscales += is - paiementIS;

    const investissements = h.investissements.filter((i) => i.mois === n).reduce((s, i) => s + i.montant, 0);
    const apports = h.apports.filter((a) => a.mois === n).reduce((s, a) => s + a.montant, 0);
    const dividendes = h.dividendes.filter((a) => a.mois === n).reduce((s, a) => s + a.montant, 0);

    const caf = net + dotations;
    const fluxExploitation = caf - variationBfr;
    const variationTresorerie = fluxExploitation - investissements + empruntsRecus - remboursements + apports - dividendes;
    tresorerie += variationTresorerie;
    immo = immo + investissements - dotations;
    capitaux = capitaux + net + apports - dividendes;
    const empruntsRestants = Math.max(0, empruntExistant) + empruntsNouveaux.reduce((s, e) => s + (e.recu ? e.restant : 0), 0);

    const totalActif = immo + stocks + creances + tresorerie;
    const totalPassif = capitaux + empruntsRestants + fournisseurs + dettesFiscales + autresNets;
    resultat.push({
      mois: libelle,
      ca: r2(ca), achats: r2(achats), externes: r2(externes), impots: r2(impots), personnel: r2(personnel), dotations: r2(dotations), financieres: r2(financieres),
      resultatAvantImpot: r2(rai), is: r2(is), resultatNet: r2(net),
      caf: r2(caf), variationBfr: r2(variationBfr), fluxExploitation: r2(fluxExploitation), investissements: r2(investissements), empruntsRecus: r2(empruntsRecus),
      remboursements: r2(remboursements), apports: r2(apports), dividendes: r2(dividendes), variationTresorerie: r2(variationTresorerie),
      immobilisationsNettes: r2(immo), stocks: r2(stocks), creancesClients: r2(creances), tresorerie: r2(tresorerie),
      capitauxPropres: r2(capitaux), empruntsRestants: r2(empruntsRestants), dettesFournisseurs: r2(fournisseurs), dettesFiscales: r2(dettesFiscales), autresNets: r2(autresNets),
      totalActif: r2(totalActif), totalPassif: r2(totalPassif), equilibre: Math.abs(totalActif - totalPassif) < 1,
    });
  }

  const min = resultat.reduce((a, b) => (b.tresorerie < a.tresorerie ? b : a), resultat[0]);
  const caTotal = resultat.reduce((s, m) => s + m.ca, 0);
  const resultatNet = resultat.reduce((s, m) => s + m.resultatNet, 0);
  return {
    mois: resultat,
    synthese: {
      caTotal, resultatNet,
      tresorerieMin: min?.tresorerie ?? base.tresorerie, moisTresorerieMin: min?.mois ?? h.debut,
      tresorerieFin: resultat.at(-1)?.tresorerie ?? base.tresorerie,
      moisDecouvert: resultat.find((m) => m.tresorerie < 0)?.mois ?? null,
      margeNette: caTotal > 0 ? Math.round((resultatNet / caTotal) * 1000) / 10 : 0,
      besoinFinancement: min && min.tresorerie < 0 ? -min.tresorerie : 0,
    },
  };
}

function normaliserSaison(s: number[]): number[] {
  const positifs = s.map((x) => (Number.isFinite(x) && x > 0 ? x : 1));
  const moyenne = positifs.reduce((a, b) => a + b, 0) / 12;
  return positifs.map((x) => x / moyenne);
}

/** Base calculée à partir des écritures d'un dossier (12 derniers mois pour le résultat, tout l'historique pour le bilan). */
export type LigneEcriture = { date: string; montant: number; debitCompte: string; creditCompte: string };

export function baseDepuisEcritures(lignes: LigneEcriture[], finPeriode: string): Base {
  const debut = ajouterMois(finPeriode, -11);
  const soldeRes = new Map<string, number>(); // débit - crédit sur 12 mois
  const soldeBil = new Map<string, number>(); // débit - crédit depuis l'origine
  for (const l of lignes) {
    const mois = l.date.slice(0, 7);
    if (mois > finPeriode) continue;
    for (const [compte, s] of [[l.debitCompte, l.montant], [l.creditCompte, -l.montant]] as [string, number][]) {
      if (!compte) continue;
      soldeBil.set(compte, (soldeBil.get(compte) ?? 0) + s);
      if (mois >= debut) soldeRes.set(compte, (soldeRes.get(compte) ?? 0) + s);
    }
  }
  const somme = (m: Map<string, number>, ...prefixes: string[]) => [...m].filter(([c]) => prefixes.some((p) => c.startsWith(p))).reduce((s, [, v]) => s + v, 0);
  return {
    ca: Math.round(-somme(soldeRes, "70")),
    achats: Math.round(somme(soldeRes, "60")),
    externes: Math.round(somme(soldeRes, "61", "62", "63", "65")),
    impots: Math.round(somme(soldeRes, "64")),
    personnel: Math.round(somme(soldeRes, "66")),
    dotations: Math.round(somme(soldeRes, "68", "69")),
    financieres: Math.round(somme(soldeRes, "67")),
    immobilisationsNettes: Math.round(somme(soldeBil, "2")),
    stocks: Math.round(somme(soldeBil, "3")),
    creancesClients: Math.round(Math.max(0, somme(soldeBil, "41"))),
    tresorerie: Math.round(somme(soldeBil, "5")),
    capitauxPropres: Math.round(-somme(soldeBil, "10", "11", "12", "13", "14", "15")),
    emprunts: Math.round(Math.max(0, -somme(soldeBil, "16", "17"))),
    dettesFournisseurs: Math.round(Math.max(0, -somme(soldeBil, "40"))),
  };
}
