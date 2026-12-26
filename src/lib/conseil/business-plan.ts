// Business plan : modèle financier prévisionnel annuel d'un projet (création ou développement d'entreprise).
// Hypothèses → chiffre d'affaires, charges, personnel, investissements, financement, besoin en fonds de roulement →
// compte de résultat, plan de financement (trésorerie), bilan, indicateurs (seuil de rentabilité, VAN, TRI, ratio de
// couverture de la dette), scénarios et sensibilités. Fonctions pures.
//
// Logique reprise d'un modèle Excel de cabinet (hypothèses → revenus → coûts → amortissements → dette → états), rendue
// générique. Conventions : année 0 = démarrage (investissements et financements initiaux, sans activité), activité à
// partir de l'année 1 ; année de 360 jours pour les délais ; TVA neutre ; impôt payé l'année de sa constatation.
// La trésorerie n'est pas une hypothèse : elle découle des flux, donc le bilan s'équilibre par construction.
import { calculatePayroll, estPaysSupporte } from "@/lib/payroll/engines";

export type ModeRevenu = "UNITES" | "CLIENTS" | "ABONNEMENT" | "COMMISSION" | "FORFAIT";
export type LigneRevenu = {
  libelle: string; mode: ModeRevenu;
  /** UNITES : quantité vendue par an ; CLIENTS : nombre de clients ; ABONNEMENT : abonnés moyens ; COMMISSION : transactions par an ; FORFAIT : nombre de contrats. */
  quantite: number;
  /** CLIENTS : achats par client et par an ; ABONNEMENT : 12 (mois) ; sinon 1. */
  frequence: number;
  /** Prix unitaire, panier moyen, mensualité, montant moyen d'une transaction ou montant d'un contrat. */
  prix: number;
  /** COMMISSION : taux de commission en % du montant de la transaction ; sinon 100. */
  taux: number;
  /** Croissance des volumes par année, en % (élément i = passage de l'année i+1 à l'année i+2) ; la dernière valeur se prolonge. */
  croissanceVolume: number[];
  croissancePrix: number;
  /** Achats consommés et coûts directs, en % du chiffre d'affaires de la ligne. */
  coutVariablePct: number;
  /** Origine d'une ligne proposée par l'assistant (estimation ou recherche sourcée), effacée quand le cabinet la valide. */
  note?: string;
};
export type ChargeFixe = { libelle: string; nature: "EXTERNES" | "IMPOTS_TAXES"; montant: number; croissance: number; note?: string };
export type Poste = { intitule: string; effectifs: number[]; salaireBrutMensuel: number; moisPayes: number; croissance: number; cadre: boolean; note?: string };
export type Investissement = { libelle: string; montant: number; annee: number; dureeAmortissement: number; note?: string };
export type Apport = { libelle: string; montant: number; annee: number };
export type Emprunt = { libelle: string; montant: number; annee: number; tauxAnnuel: number; dureeAnnees: number; differeAnnees: number };
export type Subvention = { libelle: string; montant: number; annee: number; dureeReprise: number };
export type Scenario = { volume: number; prix: number; charges: number };

export type Hypotheses = {
  general: { anneeDebut: number; duree: number; pays: string; tauxIS: number; impotMinimumPctCA: number; tauxActualisation: number; tauxChargesPatronales: number; chargesSelonPaie: boolean };
  revenus: LigneRevenu[];
  chargesFixes: ChargeFixe[];
  personnel: Poste[];
  investissements: Investissement[];
  bfr: { delaiClientsJours: number; delaiFournisseursJours: number; stockJoursAchats: number };
  financement: { apports: Apport[]; emprunts: Emprunt[]; subventions: Subvention[] };
  imprevusPct: number;
  scenarios: { pessimiste: Scenario; optimiste: Scenario };
};

export const LIBELLES_MODE: Record<ModeRevenu, { quantite: string; frequence: string; prix: string }> = {
  UNITES: { quantite: "Quantité vendue par an", frequence: "—", prix: "Prix unitaire" },
  CLIENTS: { quantite: "Nombre de clients", frequence: "Achats par client et par an", prix: "Panier moyen" },
  ABONNEMENT: { quantite: "Abonnés moyens", frequence: "Mois facturés par an", prix: "Mensualité" },
  COMMISSION: { quantite: "Transactions par an", frequence: "—", prix: "Montant moyen d'une transaction" },
  FORFAIT: { quantite: "Contrats par an", frequence: "—", prix: "Montant d'un contrat" },
};

export function hypothesesVierges(anneeDebut: number, pays = "SN"): Hypotheses {
  return {
    general: { anneeDebut, duree: 5, pays, tauxIS: 0, impotMinimumPctCA: 0, tauxActualisation: 12, tauxChargesPatronales: 0, chargesSelonPaie: true },
    revenus: [], chargesFixes: [], personnel: [], investissements: [],
    bfr: { delaiClientsJours: 30, delaiFournisseursJours: 30, stockJoursAchats: 0 },
    financement: { apports: [], emprunts: [], subventions: [] },
    imprevusPct: 5,
    scenarios: { pessimiste: { volume: -20, prix: -5, charges: 10 }, optimiste: { volume: 15, prix: 5, charges: 0 } },
  };
}

const r = (n: number) => Math.round(n);
const croissance = (taux: number[], i: number) => (taux.length ? taux[Math.min(i, taux.length - 1)] : 0) / 100;

/** Tableau d'un emprunt : intérêts, remboursement du capital et capital restant dû par année (0 à duree du projet). */
export function tableauEmprunt(e: Emprunt, horizon: number) {
  const lignes = Array.from({ length: horizon + 1 }, () => ({ interets: 0, remboursement: 0, crdFin: 0, encaissement: 0 }));
  if (e.annee > horizon) return lignes;
  lignes[e.annee].encaissement = e.montant;
  let crd = e.montant;
  const i = e.tauxAnnuel / 100, nAmort = Math.max(1, e.dureeAnnees - e.differeAnnees);
  const annuite = i ? (e.montant * i) / (1 - Math.pow(1 + i, -nAmort)) : e.montant / nAmort;
  for (let t = e.annee; t <= horizon; t++) {
    const k = t - e.annee; // années écoulées depuis l'encaissement
    if (k >= 1 && crd > 0.005) {
      const interets = crd * i;
      const remboursement = k <= e.differeAnnees ? 0 : Math.min(crd, annuite - interets);
      lignes[t].interets = interets; lignes[t].remboursement = remboursement;
      crd -= remboursement;
    }
    lignes[t].crdFin = Math.max(0, crd);
  }
  return lignes;
}

/** Charges patronales mensuelles d'un salaire brut : moteur de paie du pays s'il existe (Sénégal, Côte d'Ivoire), sinon taux saisi. */
export function chargesPatronales(brutMensuel: number, cadre: boolean, g: Hypotheses["general"]) {
  if (brutMensuel <= 0) return { montant: 0, source: "—" };
  if (g.chargesSelonPaie && estPaysSupporte(g.pays)) {
    try {
      const p = calculatePayroll(g.pays, { baseSalary: brutMensuel, absencesDays: 0, overtimeHours: 0, bonuses: 0, transportAllowance: 0, maritalStatus: "CELIBATAIRE", childrenCount: 0, isCadre: cadre });
      return { montant: p.employerContributions, source: `moteur de paie ${g.pays}` };
    } catch { /* repli sur le taux saisi */ }
  }
  return { montant: (brutMensuel * g.tauxChargesPatronales) / 100, source: `taux saisi (${g.tauxChargesPatronales} %)` };
}

/** Taux de rendement interne d'une série de flux (dichotomie) ; null s'il n'existe pas de changement de signe. */
export function tri(flux: number[]): number | null {
  const van = (t: number) => flux.reduce((s, f, k) => s + f / Math.pow(1 + t, k), 0);
  let bas = -0.99, haut = 10;
  if (van(bas) * van(haut) > 0) return null;
  for (let k = 0; k < 200; k++) { const m = (bas + haut) / 2; if (van(bas) * van(m) <= 0) haut = m; else bas = m; }
  return Math.round(((bas + haut) / 2) * 10000) / 100;
}

export type Annee = {
  annee: number; libelle: string;
  ca: number; coutVariable: number; margeBrute: number; externes: number; impotsTaxes: number; salaires: number; chargesSociales: number; personnel: number;
  ebe: number; dotations: number; resultatExploitation: number; interets: number; repriseSubventions: number; resultatAvantImpot: number; impot: number; resultatNet: number; caf: number;
  investissements: number; bfr: number; variationBfr: number; apports: number; emprunts: number; subventions: number; remboursements: number; flux: number; tresorerie: number;
  immobilisationsNettes: number; stocks: number; clients: number; tresorerieActif: number; totalActif: number;
  capital: number; reportANouveau: number; subventionsNettes: number; capitauxPropres: number; dettesFinancieres: number; fournisseurs: number; decouvert: number; totalPassif: number;
  effectif: number; seuilRentabilite: number | null; pointMortJours: number | null; dscr: number | null; fluxProjet: number;
};

/** Facteurs d'un scénario ou d'un test de sensibilité appliqués aux hypothèses. */
export type Facteurs = { volume?: number; prix?: number; charges?: number; coutVariable?: number; personnel?: number; investissements?: number };

export function calculerBusinessPlan(h: Hypotheses, f: Facteurs = {}) {
  const N = Math.max(1, Math.min(10, Math.round(h.general.duree)));
  const fv = 1 + (f.volume ?? 0) / 100, fp = 1 + (f.prix ?? 0) / 100, fc = 1 + (f.charges ?? 0) / 100;
  const fcv = 1 + (f.coutVariable ?? 0) / 100, fpers = 1 + (f.personnel ?? 0) / 100, finv = 1 + (f.investissements ?? 0) / 100;
  const sourcesCharges = new Set<string>();
  const emprunts = h.financement.emprunts.map((e) => tableauEmprunt(e, N));
  const annees: Annee[] = [];
  let tresorerie = 0, bfrPrec = 0, deficit = 0, immoBrut = 0, amortCumul = 0, capital = 0, report = 0, subvBrut = 0, reprisesCumul = 0;

  for (let t = 0; t <= N; t++) {
    // Chiffre d'affaires et coûts variables, ligne par ligne.
    let ca = 0, cv = 0;
    if (t >= 1) for (const l of h.revenus) {
      let volume = l.quantite * (l.mode === "CLIENTS" || l.mode === "ABONNEMENT" ? l.frequence : 1);
      for (let k = 2; k <= t; k++) volume *= 1 + croissance(l.croissanceVolume, k - 2);
      const prix = l.prix * (l.mode === "COMMISSION" ? l.taux / 100 : 1) * Math.pow(1 + l.croissancePrix / 100, t - 1);
      const caLigne = volume * fv * prix * fp;
      // Le coût variable suit les volumes et l'évolution normale des prix, pas l'écart de prix d'un scénario.
      ca += caLigne; cv += (volume * fv * prix * l.coutVariablePct * fcv) / 100;
    }
    let externes = 0, impotsTaxes = 0, salaires = 0, chargesSociales = 0, effectif = 0;
    if (t >= 1) {
      for (const c of h.chargesFixes) { const m = c.montant * Math.pow(1 + c.croissance / 100, t - 1) * fc; if (c.nature === "IMPOTS_TAXES") impotsTaxes += m; else externes += m; }
      for (const p of h.personnel) {
        const n = p.effectifs.length ? p.effectifs[Math.min(t - 1, p.effectifs.length - 1)] : 0;
        if (!n) continue;
        const brut = p.salaireBrutMensuel * Math.pow(1 + p.croissance / 100, t - 1) * fpers;
        const cp = chargesPatronales(brut, p.cadre, h.general);
        sourcesCharges.add(cp.source);
        effectif += n; salaires += n * brut * p.moisPayes; chargesSociales += n * cp.montant * p.moisPayes;
      }
    }
    const personnel = salaires + chargesSociales;
    const ebe = ca - cv - externes - impotsTaxes - personnel;

    // Investissements et amortissements linéaires (une acquisition de l'année 0 s'amortit dès l'année 1).
    let investissements = 0, dotations = 0;
    for (const i of h.investissements) {
      const montant = i.montant * finv;
      if (i.annee === t) investissements += montant;
      const debut = Math.max(1, i.annee);
      if (i.dureeAmortissement > 0 && t >= debut && t < debut + i.dureeAmortissement && i.annee <= N) dotations += montant / i.dureeAmortissement;
    }
    immoBrut += investissements; amortCumul += dotations;

    // Financement : apports, emprunts, subventions d'investissement reprises au résultat.
    const apports = h.financement.apports.filter((a) => a.annee === t).reduce((s, a) => s + a.montant, 0);
    let interets = 0, remboursements = 0, empruntsEnc = 0, crd = 0;
    for (const e of emprunts) { interets += e[t].interets; remboursements += e[t].remboursement; empruntsEnc += e[t].encaissement; crd += e[t].crdFin; }
    let subventions = 0, reprise = 0;
    for (const s of h.financement.subventions) {
      if (s.annee === t) subventions += s.montant;
      const debut = Math.max(1, s.annee), d = Math.max(1, s.dureeReprise);
      if (t >= debut && t < debut + d && s.annee <= N) reprise += s.montant / d;
    }

    const resultatExploitation = ebe - dotations;
    const rai = resultatExploitation - interets + reprise;
    // Impôt : taux sur le bénéfice après imputation des déficits antérieurs, et minimum en % du chiffre d'affaires s'il est saisi.
    let base = rai;
    if (base > 0) { const imput = Math.min(base, deficit); base -= imput; deficit -= imput; } else deficit += -base;
    const impot = t >= 1 ? Math.max((Math.max(0, base) * h.general.tauxIS) / 100, (ca * h.general.impotMinimumPctCA) / 100) : 0;
    const rn = rai - impot;
    const caf = rn + dotations - reprise;

    const jours = 360;
    const clients = (ca * h.bfr.delaiClientsJours) / jours, stocks = (cv * h.bfr.stockJoursAchats) / jours, fournisseurs = ((cv + externes) * h.bfr.delaiFournisseursJours) / jours;
    const bfr = clients + stocks - fournisseurs, variationBfr = bfr - bfrPrec;
    bfrPrec = bfr;
    const flux = caf - variationBfr - investissements + apports + empruntsEnc + subventions - remboursements;
    tresorerie += flux;

    capital += apports; subvBrut += subventions; reprisesCumul += reprise;
    const reportANouveau = report;
    report += rn;
    const immobilisationsNettes = immoBrut - amortCumul;
    const tresorerieActif = Math.max(0, tresorerie), decouvert = Math.max(0, -tresorerie);
    const subventionsNettes = subvBrut - reprisesCumul;
    const capitauxPropres = capital + reportANouveau + rn;
    const totalActif = immobilisationsNettes + stocks + clients + tresorerieActif;
    const totalPassif = capitauxPropres + subventionsNettes + crd + fournisseurs + decouvert;

    // Seuil de rentabilité : charges fixes / taux de marge sur coûts variables.
    const chargesFixes = externes + impotsTaxes + personnel + dotations + interets - reprise;
    const tauxMarge = ca ? (ca - cv) / ca : 0;
    const seuil = t >= 1 && tauxMarge > 0 ? chargesFixes / tauxMarge : null;
    const service = interets + remboursements;
    annees.push({
      annee: t, libelle: t === 0 ? `Démarrage ${h.general.anneeDebut}` : `An ${t} (${h.general.anneeDebut + t - 1})`,
      ca: r(ca), coutVariable: r(cv), margeBrute: r(ca - cv), externes: r(externes), impotsTaxes: r(impotsTaxes), salaires: r(salaires), chargesSociales: r(chargesSociales), personnel: r(personnel),
      ebe: r(ebe), dotations: r(dotations), resultatExploitation: r(resultatExploitation), interets: r(interets), repriseSubventions: r(reprise), resultatAvantImpot: r(rai), impot: r(impot), resultatNet: r(rn), caf: r(caf),
      investissements: r(investissements), bfr: r(bfr), variationBfr: r(variationBfr), apports: r(apports), emprunts: r(empruntsEnc), subventions: r(subventions), remboursements: r(remboursements), flux: r(flux), tresorerie: r(tresorerie),
      immobilisationsNettes: r(immobilisationsNettes), stocks: r(stocks), clients: r(clients), tresorerieActif: r(tresorerieActif), totalActif: r(totalActif),
      capital: r(capital), reportANouveau: r(reportANouveau), subventionsNettes: r(subventionsNettes), capitauxPropres: r(capitauxPropres), dettesFinancieres: r(crd), fournisseurs: r(fournisseurs), decouvert: r(decouvert), totalPassif: r(totalPassif),
      effectif, seuilRentabilite: seuil == null ? null : r(seuil), pointMortJours: seuil != null && ca ? Math.round((seuil / ca) * 360) : null,
      dscr: service > 0.5 ? Math.round(((ebe - impot) / service) * 100) / 100 : null,
      fluxProjet: r(ebe - impot - variationBfr - investissements),
    });
  }

  // Indicateurs du projet. Valeur de sortie prudente : valeur nette comptable des immobilisations et récupération du BFR en dernière année.
  const dern = annees[N];
  const fluxProjet = annees.map((a, k) => a.fluxProjet + (k === N ? dern.immobilisationsNettes + dern.bfr : 0));
  const taux = h.general.tauxActualisation / 100;
  const van = r(fluxProjet.reduce((s, x, k) => s + x / Math.pow(1 + taux, k), 0));
  let cumul = 0, delai: number | null = null;
  for (let k = 0; k <= N; k++) { const avant = cumul; cumul += annees[k].fluxProjet; if (delai == null && k > 0 && avant < 0 && cumul >= 0) delai = Math.round((k - 1 + -avant / annees[k].fluxProjet) * 10) / 10; }
  // TRI des fonds propres : apports décaissés, capitaux propres de la dernière année comme valeur de sortie comptable.
  const fluxActionnaires = annees.map((a, k) => -a.apports + (k === N ? a.capitauxPropres : 0));
  const dscrs = annees.map((a) => a.dscr).filter((x): x is number => x != null);
  const plan = planFinancementInitial(h, annees);
  return {
    annees,
    indicateurs: {
      van, triProjet: tri(fluxProjet), triFondsPropres: tri(fluxActionnaires), delaiRecuperation: delai,
      dscrMin: dscrs.length ? Math.min(...dscrs) : null,
      tresorerieMin: Math.min(...annees.map((a) => a.tresorerie)),
      resultatCumule: annees.reduce((s, a) => s + a.resultatNet, 0),
      autonomieFinanciere: dern.totalPassif ? Math.round(((dern.capitauxPropres + dern.subventionsNettes) / dern.totalPassif) * 1000) / 10 : null,
      endettement: dern.capitauxPropres > 0 ? Math.round((dern.dettesFinancieres / dern.capitauxPropres) * 100) / 100 : null,
    },
    emprunts: h.financement.emprunts.map((e, k) => ({ libelle: e.libelle, lignes: emprunts[k].map((l, t) => ({ annee: t, interets: r(l.interets), remboursement: r(l.remboursement), crdFin: r(l.crdFin) })) })),
    planInitial: plan,
    sourcesCharges: [...sourcesCharges],
    controles: controles(h, annees, plan),
  };
}
export type ResultatBP = ReturnType<typeof calculerBusinessPlan>;

/** Plan de financement de démarrage : emplois (investissements de l'année 0, BFR de la première année, imprévus) et ressources de l'année 0. */
export function planFinancementInitial(h: Hypotheses, annees: Annee[]) {
  const invest = h.investissements.filter((i) => i.annee === 0);
  const totalInvest = invest.reduce((s, i) => s + i.montant, 0);
  const bfr = annees[1]?.bfr ?? 0;
  const imprevus = (totalInvest * h.imprevusPct) / 100;
  const emplois = [...invest.map((i) => ({ libelle: i.libelle, montant: r(i.montant) })), { libelle: "Besoin en fonds de roulement de la première année", montant: r(Math.max(0, bfr)) }, { libelle: `Imprévus (${h.imprevusPct} % des investissements)`, montant: r(imprevus) }];
  const ressources = [
    ...h.financement.apports.filter((a) => a.annee === 0).map((a) => ({ libelle: a.libelle || "Apport en capital", montant: r(a.montant) })),
    ...h.financement.emprunts.filter((e) => e.annee === 0).map((e) => ({ libelle: e.libelle || "Emprunt", montant: r(e.montant) })),
    ...h.financement.subventions.filter((s) => s.annee === 0).map((s) => ({ libelle: s.libelle || "Subvention", montant: r(s.montant) })),
  ];
  const totalEmplois = emplois.reduce((s, x) => s + x.montant, 0), totalRessources = ressources.reduce((s, x) => s + x.montant, 0);
  return { emplois, ressources, totalEmplois, totalRessources, ecart: totalRessources - totalEmplois };
}

function controles(h: Hypotheses, annees: Annee[], plan: ReturnType<typeof planFinancementInitial>) {
  const c: { niveau: "erreur" | "alerte" | "info"; texte: string }[] = [];
  const deseq = annees.filter((a) => Math.abs(a.totalActif - a.totalPassif) > 2);
  if (deseq.length) c.push({ niveau: "erreur", texte: `Bilan déséquilibré : ${deseq.map((a) => a.libelle).join(", ")}.` });
  if (!h.revenus.length) c.push({ niveau: "alerte", texte: "Aucune ligne de chiffre d'affaires." });
  const negatives = annees.filter((a) => a.tresorerie < 0);
  if (negatives.length) c.push({ niveau: "alerte", texte: `Trésorerie négative : ${negatives.map((a) => `${a.libelle} (${a.tresorerie.toLocaleString("fr-FR")})`).join(", ")}. Prévoir des apports, un emprunt ou un découvert autorisé.` });
  if (plan.ecart < 0) c.push({ niveau: "alerte", texte: `Plan de financement de démarrage non couvert : il manque ${(-plan.ecart).toLocaleString("fr-FR")}.` });
  const faibles = annees.filter((a) => a.dscr != null && a.dscr < 1.2);
  if (faibles.length) c.push({ niveau: "alerte", texte: `Couverture de la dette inférieure à 1,2 : ${faibles.map((a) => `${a.libelle} (${a.dscr})`).join(", ")}. Les banques demandent en général une marge au-dessus de 1.` });
  if (!h.general.tauxIS && !h.general.impotMinimumPctCA) c.push({ niveau: "info", texte: "Aucun taux d'impôt saisi : le résultat est calculé avant impôt sur les bénéfices." });
  if (h.personnel.length && !h.general.chargesSelonPaie && !h.general.tauxChargesPatronales) c.push({ niveau: "info", texte: "Aucun taux de charges patronales saisi." });
  if (h.personnel.length && h.general.chargesSelonPaie && !estPaysSupporte(h.general.pays) && !h.general.tauxChargesPatronales) c.push({ niveau: "alerte", texte: `Pas de moteur de paie pour ${h.general.pays} : saisissez un taux de charges patronales.` });
  return c;
}

/** Les trois scénarios (pessimiste, réaliste, optimiste) résumés. */
export function scenarios(h: Hypotheses) {
  const resume = (nom: string, f: Facteurs) => {
    const x = calculerBusinessPlan(h, f);
    const N = x.annees.length - 1;
    return { nom, facteurs: f, caDerniereAnnee: x.annees[N].ca, resultatCumule: x.indicateurs.resultatCumule, tresorerieMin: x.indicateurs.tresorerieMin, van: x.indicateurs.van, triProjet: x.indicateurs.triProjet, dscrMin: x.indicateurs.dscrMin };
  };
  return [resume("Pessimiste", h.scenarios.pessimiste), resume("Réaliste", {}), resume("Optimiste", h.scenarios.optimiste)];
}

/** Sensibilité de la VAN et du résultat cumulé à chaque hypothèse, à −10 % et +10 %, triée par ampleur. */
export function sensibilites(h: Hypotheses, ecart = 10) {
  const base = calculerBusinessPlan(h).indicateurs;
  const variables: [keyof Facteurs, string][] = [["volume", "Volumes vendus"], ["prix", "Prix de vente"], ["coutVariable", "Coûts variables"], ["charges", "Charges fixes"], ["personnel", "Salaires"], ["investissements", "Investissements"]];
  return variables.map(([cle, libelle]) => {
    const bas = calculerBusinessPlan(h, { [cle]: -ecart }).indicateurs, haut = calculerBusinessPlan(h, { [cle]: ecart }).indicateurs;
    return { cle, libelle, vanBas: bas.van - base.van, vanHaut: haut.van - base.van, resultatBas: bas.resultatCumule - base.resultatCumule, resultatHaut: haut.resultatCumule - base.resultatCumule };
  }).sort((a, b) => Math.max(Math.abs(b.vanBas), Math.abs(b.vanHaut)) - Math.max(Math.abs(a.vanBas), Math.abs(a.vanHaut)));
}
