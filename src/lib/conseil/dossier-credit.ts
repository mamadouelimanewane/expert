// Dossier de crédit pour petites entreprises : activité reconstituée à partir des mouvements de trésorerie (comptabilité,
// relevés bancaires, mobile money ou fichier déposé), capacité de remboursement, montant empruntable maximal, tableau de
// remboursement, pièces à fournir. Fonctions pures.
//
// Principe : une banque prête sur la trésorerie que l'entreprise dégage réellement. L'excédent mensuel (encaissements
// d'exploitation − décaissements d'exploitation, hors service de la dette) doit couvrir les échéances avec une marge :
// couverture = excédent / (échéances existantes + nouvelle échéance), à tenir au-dessus d'un seuil (1,3 par défaut).

export type SourceMouvement = "COMPTA" | "BANQUE" | "MOBILE_MONEY" | "FICHIER";
/** Nature d'un mouvement : exploitation, échéance d'un prêt existant, ou exclu (virement interne, apport, déblocage de prêt). */
export type Nature = "EXPLOITATION" | "ECHEANCE" | "EXCLU";
export type Mouvement = { date: string; montant: number; sens: "IN" | "OUT"; libelle?: string; nature?: Nature; source: SourceMouvement };
export type Mois = { mois: string; encaissements: number; decaissements: number; echeances: number; exclus: number; excedent: number };

const r = (n: number) => Math.round(n);

const RX_INTERNE = /virement interne|transfert interne|entre (mes|nos|vos)? ?comptes|transfert vers (mon|le) compte|approvisionnement (compte|wallet|portefeuille)|alimentation (du )?compte/i;
const RX_DEBLOCAGE = /d[ée]blocage|d[ée]caissement (du |de )?(pr[eê]t|cr[ée]dit)|mise (à|a) disposition (du )?(pr[eê]t|cr[ée]dit)|versement (du )?(pr[eê]t|cr[ée]dit)/i;
const RX_ECHEANCE = /[ée]ch[ée]ance|remboursement (du |de )?(pr[eê]t|cr[ée]dit|emprunt)|mensualit[ée]|annuit[ée]|amortissement (du )?pr[eê]t/i;
const RX_APPORT = /apport (en )?capital|lib[ée]ration (du )?capital|augmentation de capital/i;

/** Nature d'un mouvement de relevé d'après son libellé (heuristique, modifiable par le cabinet). */
export function natureParLibelle(sens: "IN" | "OUT", libelle = ""): Nature {
  if (RX_INTERNE.test(libelle)) return "EXCLU";
  if (sens === "IN" && (RX_DEBLOCAGE.test(libelle) || RX_APPORT.test(libelle))) return "EXCLU";
  if (sens === "OUT" && RX_ECHEANCE.test(libelle)) return "ECHEANCE";
  return "EXPLOITATION";
}

/**
 * Mouvements de trésorerie tirés des écritures : une écriture qui touche la trésorerie (classe 5 hors 58 et 59) donne un
 * mouvement ; la contrepartie dit sa nature (16 : prêt — déblocage exclu, remboursement compté en échéance ; 10 : apport
 * exclu ; 67 avec 16 : intérêts compris dans l'échéance).
 */
export function mouvementsDepuisEcritures(lignes: { ecritureId: string; date: Date | string; compte: string; debit: number; credit: number }[]): Mouvement[] {
  const par = new Map<string, typeof lignes>();
  for (const l of lignes) { const g = par.get(l.ecritureId) ?? []; g.push(l); par.set(l.ecritureId, g); }
  const out: Mouvement[] = [];
  const estTreso = (c: string) => c.startsWith("5") && !c.startsWith("58") && !c.startsWith("59");
  for (const g of par.values()) {
    const treso = g.filter((l) => estTreso(l.compte)).reduce((s, l) => s + l.debit - l.credit, 0);
    if (Math.abs(treso) < 0.5) continue;
    const contreparties = g.filter((l) => !estTreso(l.compte)).map((l) => l.compte);
    const pret = contreparties.some((c) => c.startsWith("16") || c.startsWith("17"));
    const apport = contreparties.some((c) => c.startsWith("10"));
    const d = g[0].date;
    const date = (typeof d === "string" ? d : d.toISOString()).slice(0, 10);
    const sens = treso > 0 ? "IN" : "OUT";
    const nature: Nature = sens === "IN" ? (pret || apport ? "EXCLU" : "EXPLOITATION") : pret ? "ECHEANCE" : "EXPLOITATION";
    out.push({ date, montant: Math.abs(treso), sens, nature, source: "COMPTA" });
  }
  return out;
}

/** Activité mois par mois sur les N derniers mois complets avant la date de fin. */
export function activiteMensuelle(mouvements: Mouvement[], fin: Date, nbMois = 12): Mois[] {
  const mois: Mois[] = [];
  for (let k = nbMois; k >= 1; k--) {
    const d = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() - k + 1, 1));
    mois.push({ mois: d.toISOString().slice(0, 7), encaissements: 0, decaissements: 0, echeances: 0, exclus: 0, excedent: 0 });
  }
  const index = new Map(mois.map((m, i) => [m.mois, i]));
  for (const mv of mouvements) {
    const i = index.get(mv.date.slice(0, 7));
    if (i == null || !(mv.montant > 0)) continue;
    const nature = mv.nature ?? natureParLibelle(mv.sens, mv.libelle);
    const m = mois[i];
    if (nature === "EXCLU") m.exclus += mv.montant;
    else if (nature === "ECHEANCE") m.echeances += mv.montant;
    else if (mv.sens === "IN") m.encaissements += mv.montant;
    else m.decaissements += mv.montant;
  }
  for (const m of mois) { m.encaissements = r(m.encaissements); m.decaissements = r(m.decaissements); m.echeances = r(m.echeances); m.exclus = r(m.exclus); m.excedent = m.encaissements - m.decaissements; }
  return mois;
}

const moyenne = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);
const mediane = (x: number[]) => { if (!x.length) return 0; const t = [...x].sort((a, b) => a - b); const m = Math.floor(t.length / 2); return t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2; };

/** Indicateurs de l'activité : moyennes, régularité, tendance, excédent retenu (prudent : le plus bas entre moyenne et médiane). */
export function statistiquesActivite(mois: Mois[]) {
  const actifs = mois.filter((m) => m.encaissements > 0 || m.decaissements > 0);
  const enc = actifs.map((m) => m.encaissements), exc = actifs.map((m) => m.excedent);
  const moy = moyenne(enc);
  const ecartType = actifs.length > 1 ? Math.sqrt(moyenne(enc.map((v) => (v - moy) ** 2))) : 0;
  const debut = actifs.slice(0, 3), finM = actifs.slice(-3);
  const tendance = debut.length && finM.length && moyenne(debut.map((m) => m.encaissements)) > 0 ? Math.round((moyenne(finM.map((m) => m.encaissements)) / moyenne(debut.map((m) => m.encaissements)) - 1) * 1000) / 10 : null;
  const excedentRetenu = Math.min(moyenne(exc), mediane(exc));
  return {
    moisCouverts: actifs.length,
    encaissementsMoyens: r(moy), encaissementsMedians: r(mediane(enc)),
    encaissementsAnnuels: r(enc.reduce((s, v) => s + v, 0)),
    moisMin: actifs.length ? actifs.reduce((a, b) => (b.encaissements < a.encaissements ? b : a)).mois : null,
    moisMax: actifs.length ? actifs.reduce((a, b) => (b.encaissements > a.encaissements ? b : a)).mois : null,
    regularite: moy ? Math.round((ecartType / moy) * 100) : null, // coefficient de variation en %
    tendancePct: tendance,
    excedentMoyen: r(moyenne(exc)),
    excedentRetenu: r(Math.max(0, excedentRetenu)),
    echeancesExistantes: r(moyenne(actifs.map((m) => m.echeances))),
    moisDeficitaires: actifs.filter((m) => m.excedent < 0).length,
  };
}
export type Statistiques = ReturnType<typeof statistiquesActivite>;

/** Échéance constante d'un prêt (taux annuel, durée en mois). */
export function echeanceConstante(montant: number, tauxAnnuel: number, dureeMois: number) {
  const i = tauxAnnuel / 100 / 12;
  if (dureeMois <= 0) return 0;
  return i ? (montant * i) / (1 - Math.pow(1 + i, -dureeMois)) : montant / dureeMois;
}
/** Capital que permet une échéance donnée. */
export function capitalPourEcheance(echeance: number, tauxAnnuel: number, dureeMois: number) {
  const i = tauxAnnuel / 100 / 12;
  if (echeance <= 0 || dureeMois <= 0) return 0;
  return i ? (echeance * (1 - Math.pow(1 + i, -dureeMois))) / i : echeance * dureeMois;
}

export type Demande = { montant: number; dureeMois: number; tauxAnnuel: number; differeMois: number; couvertureCible: number; apport: number; coutProjet: number };

/** Capacité de remboursement : échéance supportable, montant maximal, et appréciation de la demande. */
export function capaciteRemboursement(stats: Statistiques, d: Demande) {
  const cible = Math.max(1, d.couvertureCible || 1.3);
  const echeanceSupportable = Math.max(0, stats.excedentRetenu / cible - stats.echeancesExistantes);
  const nAmort = Math.max(1, d.dureeMois - d.differeMois);
  const montantMax = r(capitalPourEcheance(echeanceSupportable, d.tauxAnnuel, nAmort));
  const echeance = r(echeanceConstante(d.montant, d.tauxAnnuel, nAmort));
  const service = stats.echeancesExistantes + echeance;
  const couverture = service > 0 ? Math.round((stats.excedentRetenu / service) * 100) / 100 : null;
  const partEncaissements = stats.encaissementsMoyens ? Math.round((service / stats.encaissementsMoyens) * 1000) / 10 : null;
  const variantes = [12, 18, 24, 36, 48, 60].map((m) => ({ dureeMois: m, montantMax: r(capitalPourEcheance(echeanceSupportable, d.tauxAnnuel, Math.max(1, m - d.differeMois))), echeancePourDemande: r(echeanceConstante(d.montant, d.tauxAnnuel, Math.max(1, m - d.differeMois))) }));
  const apportPct = d.coutProjet > 0 ? Math.round((d.apport / d.coutProjet) * 1000) / 10 : null;
  let verdict: "COHERENTE" | "LIMITE" | "EXCESSIVE";
  if (couverture == null || d.montant <= montantMax) verdict = "COHERENTE";
  else if (couverture >= 1) verdict = "LIMITE";
  else verdict = "EXCESSIVE";
  return { couvertureCible: cible, echeanceSupportable: r(echeanceSupportable), montantMax, echeance, couverture, partEncaissements, variantes, apportPct, verdict };
}
export type Capacite = ReturnType<typeof capaciteRemboursement>;

/** Tableau de remboursement mensuel (différé : intérêts seuls). */
export function tableauRemboursement(montant: number, tauxAnnuel: number, dureeMois: number, differeMois: number) {
  const i = tauxAnnuel / 100 / 12, nAmort = Math.max(1, dureeMois - differeMois);
  const ech = echeanceConstante(montant, tauxAnnuel, nAmort);
  const lignes: { mois: number; echeance: number; interets: number; capital: number; restant: number }[] = [];
  let crd = montant;
  for (let m = 1; m <= dureeMois && crd > 0.5; m++) {
    const interets = crd * i;
    const capital = m <= differeMois ? 0 : Math.min(crd, ech - interets);
    crd -= capital;
    lignes.push({ mois: m, echeance: r(interets + capital), interets: r(interets), capital: r(capital), restant: r(Math.max(0, crd)) });
  }
  return { lignes, totalInterets: lignes.reduce((s, l) => s + l.interets, 0), coutTotal: lignes.reduce((s, l) => s + l.echeance, 0) };
}

export type Garantie = { nature: string; description: string; valeur: number };

/** Points d'attention du dossier, du plus bloquant au moins bloquant. */
export function pointsAttention(stats: Statistiques, cap: Capacite, d: Demande, garanties: Garantie[]) {
  const p: { niveau: "bloquant" | "attention" | "info"; texte: string }[] = [];
  if (stats.moisCouverts < 6) p.push({ niveau: "bloquant", texte: `Seulement ${stats.moisCouverts} mois d'activité retracés : les banques demandent en général au moins 6 à 12 mois de relevés.` });
  if (cap.verdict === "EXCESSIVE") p.push({ niveau: "bloquant", texte: `La demande dépasse la capacité de remboursement : couverture de ${cap.couverture} pour un objectif de ${cap.couvertureCible}. Montant raisonnable sur ${d.dureeMois} mois : ${cap.montantMax.toLocaleString("fr-FR")}.` });
  else if (cap.verdict === "LIMITE") p.push({ niveau: "attention", texte: `Demande au-dessus du montant prudent (${cap.montantMax.toLocaleString("fr-FR")}) : couverture de ${cap.couverture}, sous l'objectif de ${cap.couvertureCible}. Allonger la durée, augmenter l'apport ou réduire le montant.` });
  if (stats.excedentRetenu <= 0) p.push({ niveau: "bloquant", texte: "L'activité retracée ne dégage pas d'excédent de trésorerie : pas de capacité de remboursement démontrée." });
  if (stats.regularite != null && stats.regularite > 50) p.push({ niveau: "attention", texte: `Encaissements très irréguliers d'un mois à l'autre (variation de ${stats.regularite} %) : expliquer la saisonnalité, prévoir un différé ou des échéances adaptées.` });
  if (stats.moisDeficitaires > 2) p.push({ niveau: "attention", texte: `${stats.moisDeficitaires} mois où les décaissements dépassent les encaissements.` });
  if (stats.tendancePct != null && stats.tendancePct < -15) p.push({ niveau: "attention", texte: `Activité en baisse de ${-stats.tendancePct} % entre le début et la fin de la période.` });
  if (stats.echeancesExistantes > 0) p.push({ niveau: "info", texte: `Échéances de prêts existants retracées : ${stats.echeancesExistantes.toLocaleString("fr-FR")} par mois en moyenne, déduites de la capacité.` });
  if (d.coutProjet > 0 && cap.apportPct != null && cap.apportPct < 10) p.push({ niveau: "attention", texte: `Apport personnel de ${cap.apportPct} % du coût du projet : un apport plus élevé rassure la banque.` });
  if (d.coutProjet > 0 && d.apport + d.montant < d.coutProjet) p.push({ niveau: "attention", texte: `Apport et crédit ne couvrent pas le coût du projet (il manque ${(d.coutProjet - d.apport - d.montant).toLocaleString("fr-FR")}).` });
  if (!garanties.length) p.push({ niveau: "attention", texte: "Aucune garantie proposée : envisager le nantissement du matériel financé, une caution ou un fonds de garantie." });
  return p.sort((a, b) => ["bloquant", "attention", "info"].indexOf(a.niveau) - ["bloquant", "attention", "info"].indexOf(b.niveau));
}

export type TypeEntreprise = "INDIVIDUELLE" | "SOCIETE" | "PORTEUR";
/** Pièces habituellement demandées, selon la forme de l'entreprise et l'objet du crédit (liste à adapter à chaque banque). */
export function piecesRequises(type: TypeEntreprise, objet: string, avecEtatsFinanciers: boolean) {
  const p: { cle: string; libelle: string }[] = [
    { cle: "demande", libelle: "Lettre de demande de crédit signée" },
    { cle: "identite", libelle: type === "SOCIETE" ? "Pièces d'identité du ou des dirigeants" : "Pièce d'identité de l'exploitant" },
    { cle: "residence", libelle: "Justificatif de domicile ou de localisation de l'activité" },
    { cle: "rccm", libelle: type === "PORTEUR" ? "Registre du commerce (ou récépissé de demande)" : "Registre du commerce (RCCM)" },
    { cle: "fiscal", libelle: "Numéro d'identification fiscale (NINEA, IFU, NIF ou compte contribuable)" },
    { cle: "releves", libelle: "Relevés bancaires et de mobile money des 6 à 12 derniers mois" },
    { cle: "synthese", libelle: "Fiche de synthèse et plan de trésorerie (produits par l'application)" },
  ];
  if (type === "SOCIETE") p.push({ cle: "statuts", libelle: "Statuts et procès-verbal autorisant l'emprunt" });
  if (avecEtatsFinanciers) p.push({ cle: "etats", libelle: "États financiers des deux derniers exercices" });
  if (/[ée]quipement|mat[ée]riel|v[ée]hicule|machine|investissement/i.test(objet)) p.push({ cle: "devis", libelle: "Devis ou factures pro forma des équipements" });
  if (/local|b[aâ]timent|travaux|construction/i.test(objet)) p.push({ cle: "bail", libelle: "Bail, titre de propriété ou devis des travaux" });
  if (/stock|marchandise|fonds de roulement|tr[ée]sorerie/i.test(objet)) p.push({ cle: "commandes", libelle: "Bons de commande, contrats ou factures clients justifiant le besoin" });
  p.push({ cle: "garanties", libelle: "Justificatifs des garanties proposées" });
  return p;
}

/** Agrégats mensuels de tous les mois présents dans une liste de mouvements (relevé déposé), et fin de la période couverte. */
export function agregerParMois(mouvements: Mouvement[]) {
  if (!mouvements.length) return { mois: [] as Omit<Mois, "excedent">[], fin: null as string | null };
  const dates = mouvements.map((m) => m.date).sort();
  const derniere = dates[dates.length - 1];
  const fin = new Date(`${derniere.slice(0, 7)}-01T00:00:00Z`);
  const finMois = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() + 1, 0));
  const premier = new Date(`${dates[0].slice(0, 7)}-01T00:00:00Z`);
  const nb = (finMois.getUTCFullYear() - premier.getUTCFullYear()) * 12 + finMois.getUTCMonth() - premier.getUTCMonth() + 1;
  const mois = activiteMensuelle(mouvements, finMois, Math.min(36, nb)).map(({ excedent: _e, ...m }) => m);
  return { mois, fin: finMois.toISOString().slice(0, 10) };
}
