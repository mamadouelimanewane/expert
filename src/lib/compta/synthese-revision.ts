// Synthèse de révision : alertes juridiques et continuité d'exploitation, cadrages de cohérence,
// tests sur les écritures à risque, tableau des ajustements proposés et anomalies non corrigées.
// Fonctions pures : aucun accès à la base. Les seuils et références sont des aides au jugement,
// la conclusion appartient à l'expert (règles validées provisoirement, à confirmer par un praticien).

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

export type LigneSolde = { compte: string; debit: number; credit: number; an?: boolean };

/** Solde (débit − crédit) des comptes dont le numéro commence par l'un des préfixes. */
export function solde(lignes: LigneSolde[], prefixes: string[], exclus: string[] = []) {
  let s = 0;
  for (const l of lignes) if (prefixes.some((p) => l.compte.startsWith(p)) && !exclus.some((p) => l.compte.startsWith(p))) s += l.debit - l.credit;
  return r2(s);
}
/** Mouvements au crédit (ou au débit) des comptes visés, à-nouveaux exclus par l'appelant. */
export function mouvement(lignes: LigneSolde[], prefixes: string[], sens: "debit" | "credit") {
  let s = 0;
  for (const l of lignes) if (!l.an && prefixes.some((p) => l.compte.startsWith(p))) s += l[sens];
  return r2(s);
}

// ───────────────────────── Alertes juridiques et continuité ─────────────────────────

export type Agregats = {
  capitalSocial: number;
  capitauxPropres: number;
  resultat: number;
  reserveLegale: number;
  fondsRoulement: number;
  tresorerieNette: number;
  caf: number;
};

/** Agrégats de la balance : capitaux propres = comptes 10 à 15 + résultat en cours (classes 6 à 8). */
export function agregatsBilan(lignes: LigneSolde[]): Agregats {
  const resultat = r2(-solde(lignes, ["6", "7", "8"]));
  const capitalSocial = r2(-solde(lignes, ["101", "102", "103", "104"]));
  const capitauxPropres = r2(-solde(lignes, ["10", "11", "12", "13", "14", "15"]) + resultat);
  const reserveLegale = r2(-solde(lignes, ["111"]));
  const ressourcesStables = r2(capitauxPropres - solde(lignes, ["16", "17", "18", "19"]));
  const actifImmobilise = solde(lignes, ["2"]);
  const fondsRoulement = r2(ressourcesStables - actifImmobilise);
  const tresorerieNette = r2(solde(lignes, ["5"]));
  // CAF additive : résultat + dotations − reprises (dont quote-part de subventions virée, 865) + valeur comptable des cessions − produits de cession.
  const dotations = solde(lignes, ["681", "691", "697", "85"]);
  const reprises = -solde(lignes, ["791", "797", "798", "799", "86"]);
  const caf = r2(resultat + dotations - reprises + solde(lignes, ["81"]) - -solde(lignes, ["82"]));
  return { capitalSocial, capitauxPropres, resultat, reserveLegale, fondsRoulement, tresorerieNette, caf };
}

export type Alerte = { code: string; niveau: "CRITIQUE" | "ATTENTION" | "INFO"; titre: string; detail: string; reference?: string };

const FORMES_PAR_ACTIONS = /^(SA|SAS|SASU|SAU|SOCIETE ANONYME|SOCIETE PAR ACTIONS)/i;
const FORMES_SARL = /^(SARL|SARLU|SUARL|EURL)/i;

/** Forme sociale normalisée : SA (SA, SAS, SASU), SARL, ou AUTRE (GIE, association, entreprise individuelle…). */
export function familleForme(forme: string | null | undefined): "SA" | "SARL" | "AUTRE" | "INCONNUE" {
  const f = (forme ?? "").trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase();
  if (!f) return "INCONNUE";
  if (FORMES_SARL.test(f) || f.includes("RESPONSABILITE LIMITEE")) return "SARL";
  if (FORMES_PAR_ACTIONS.test(f) || f.includes("ANONYME") || f.includes("PAR ACTIONS SIMPLIFIEE")) return "SA";
  return "AUTRE";
}

const f0 = (n: number) => Math.round(n).toLocaleString("fr-FR");

/**
 * Alertes : capitaux propres inférieurs à la moitié du capital (art. 664 à 668 AUSCGIE pour la société anonyme ;
 * dispositions équivalentes de l'Acte uniforme pour la SARL), capitaux propres négatifs, et indicateurs usuels
 * de risque sur la continuité d'exploitation. Aucune alerte ne vaut conclusion : l'expert apprécie.
 */
export function alertesJuridiques(p: Agregats & { forme: string | null | undefined; resultatsAnterieurs: number[] }): Alerte[] {
  const a: Alerte[] = [];
  const famille = familleForme(p.forme);
  const societe = famille === "SA" || famille === "SARL";
  if (p.capitauxPropres < 0) a.push({ code: "CP_NEGATIFS", niveau: "CRITIQUE", titre: "Capitaux propres négatifs", detail: `Capitaux propres de ${f0(p.capitauxPropres)} : l'actif ne couvre plus les dettes. La continuité d'exploitation doit être appréciée et documentée.` });
  if (societe && p.capitalSocial > 0 && p.capitauxPropres < p.capitalSocial / 2) {
    a.push({
      code: "CP_MOITIE_CAPITAL",
      niveau: "CRITIQUE",
      titre: "Capitaux propres inférieurs à la moitié du capital social",
      detail: `Capitaux propres ${f0(p.capitauxPropres)} pour un capital de ${f0(p.capitalSocial)} (moitié : ${f0(p.capitalSocial / 2)}). Les associés doivent être consultés dans les quatre mois qui suivent l'approbation des comptes sur la dissolution anticipée ou la poursuite ; en cas de poursuite, la société doit reconstituer ses capitaux propres ou réduire son capital au plus tard à la clôture du deuxième exercice suivant. Décision à déposer au RCCM et à publier.`,
      reference: famille === "SA" ? "AUSCGIE, art. 664 à 668 (société anonyme ; applicable à la SAS par renvoi, à vérifier selon les statuts)" : "AUSCGIE, dispositions relatives à la SARL (article à confirmer par le praticien)",
    });
  } else if (famille === "INCONNUE" && p.capitalSocial > 0 && p.capitauxPropres < p.capitalSocial / 2) {
    a.push({ code: "CP_MOITIE_FORME", niveau: "ATTENTION", titre: "Capitaux propres inférieurs à la moitié du capital (forme sociale non renseignée)", detail: "Renseignez la forme juridique du dossier : pour une SA, une SAS ou une SARL, une procédure légale de consultation des associés s'applique." });
  }
  const pertes = [p.resultat, ...p.resultatsAnterieurs];
  let consecutives = 0;
  for (const r of pertes) { if (r < 0) consecutives++; else break; }
  if (consecutives >= 2) a.push({ code: "PERTES_SUCCESSIVES", niveau: "ATTENTION", titre: `${consecutives} exercices déficitaires consécutifs`, detail: "Pertes répétées : indicateur de risque sur la continuité d'exploitation, à rapprocher des prévisions de trésorerie de la direction." });
  if (p.fondsRoulement < 0) a.push({ code: "FR_NEGATIF", niveau: "ATTENTION", titre: "Fonds de roulement négatif", detail: `Les ressources stables (${f0(p.fondsRoulement)} de déficit) ne financent pas l'actif immobilisé : l'actif immobilisé est financé par des dettes à court terme.` });
  if (p.tresorerieNette < 0) a.push({ code: "TRESORERIE_NEGATIVE", niveau: "ATTENTION", titre: "Trésorerie nette négative", detail: `Trésorerie nette de ${f0(p.tresorerieNette)} : dépendance aux concours bancaires courants.` });
  if (p.caf < 0) a.push({ code: "CAF_NEGATIVE", niveau: "ATTENTION", titre: "Capacité d'autofinancement négative", detail: `L'activité consomme de la trésorerie (CAF estimée ${f0(p.caf)}).` });
  if (societe && p.resultat > 0 && p.capitalSocial > 0 && p.reserveLegale < p.capitalSocial / 5) a.push({ code: "RESERVE_LEGALE", niveau: "INFO", titre: "Dotation à la réserve légale à prévoir", detail: `Réserve légale ${f0(p.reserveLegale)} pour un plafond d'un cinquième du capital (${f0(p.capitalSocial / 5)}) : prélever un dixième du bénéfice, diminué des pertes antérieures, lors de l'affectation du résultat.` });
  if (!a.length) a.push({ code: "AUCUNE", niveau: "INFO", titre: "Aucune alerte sur les indicateurs suivis", detail: "Capitaux propres, pertes successives, fonds de roulement, trésorerie et capacité d'autofinancement ne déclenchent pas d'alerte. Cela ne dispense pas d'apprécier la continuité d'exploitation." });
  return a;
}

// ───────────────────────── Cadrages de cohérence ─────────────────────────

export type Cadrage = {
  code: string;
  titre: string;
  unite: "%" | "jours";
  valeurN: number | null;
  valeurN1: number | null;
  reference: number | null;
  origineReference: "N-1" | "PARAMETRE" | null;
  base: number;
  montant: number;
  attendu: number | null;
  ecart: number | null;
  statut: "OK" | "ECART" | "INFO";
  commentaire: string;
};

const taux = (num: number, den: number) => (Math.abs(den) > 0.005 ? r1((num / den) * 100) : null);
const jours = (num: number, den: number) => (Math.abs(den) > 0.005 ? Math.round((num / den) * 360) : null);

/**
 * Cadrages : chaque grandeur est rapprochée de sa base (taux apparent) et comparée au taux de référence
 * (paramètre du dossier s'il existe, sinon taux de l'exercice précédent). L'écart en montant
 * (réel − base × taux de référence) est comparé au seuil de signification.
 */
export function cadrages(n: LigneSolde[], n1: LigneSolde[], o: { tauxTVA?: number | null; seuil: number; toleranceTaux?: number; toleranceJours?: number }): Cadrage[] {
  const tolT = o.toleranceTaux ?? 3, tolJ = o.toleranceJours ?? 15;
  const out: Cadrage[] = [];
  const ajouter = (c: Omit<Cadrage, "attendu" | "ecart" | "statut" | "origineReference" | "reference"> & { referenceParametre?: number | null; tolerance: number; mesure: "taux" | "jours" }) => {
    const ref = c.referenceParametre ?? c.valeurN1;
    const origine = c.referenceParametre != null ? "PARAMETRE" : c.valeurN1 != null ? "N-1" : null;
    let attendu: number | null = null, ecart: number | null = null, statut: Cadrage["statut"] = "INFO";
    if (ref != null && c.valeurN != null) {
      attendu = c.mesure === "taux" ? r2((c.base * ref) / 100) : r2((c.base * ref) / 360);
      ecart = r2(c.montant - attendu);
      const horsTolerance = Math.abs(c.valeurN - ref) > c.tolerance;
      const significatif = o.seuil > 0 ? Math.abs(ecart) >= o.seuil : true;
      statut = horsTolerance && significatif ? "ECART" : "OK";
    }
    out.push({ code: c.code, titre: c.titre, unite: c.unite, valeurN: c.valeurN, valeurN1: c.valeurN1, reference: ref, origineReference: origine, base: c.base, montant: c.montant, attendu, ecart, statut, commentaire: c.commentaire });
  };
  const bloc = (l: LigneSolde[]) => {
    const remun = solde(l, ["661", "662", "663"]);
    const social = solde(l, ["664"]);
    const interets = solde(l, ["671", "672", "673", "674"]);
    const emprunts = -solde(l, ["16", "17"]);
    const ca = -solde(l, ["70"]);
    const tvaCollectee = mouvement(l, ["4431", "4432", "4433"], "credit") - mouvement(l, ["4431", "4432", "4433"], "debit");
    const dotations = solde(l, ["6812", "6813"]);
    const immoAmortissables = solde(l, ["21", "23", "24"]);
    const clients = solde(l, ["411", "416", "418"]);
    const fournisseurs = -solde(l, ["401", "408"]);
    const achats = solde(l, ["60", "61", "62", "63"], ["603"]);
    const coutMarchandises = solde(l, ["601", "6031"]);
    const ventesMarchandises = -solde(l, ["701"]);
    return { remun, social, interets, emprunts, ca, tvaCollectee, dotations, immoAmortissables, clients, fournisseurs, achats, coutMarchandises, ventesMarchandises };
  };
  const a = bloc(n), b = bloc(n1);
  if (a.remun > 0) ajouter({ code: "CHARGES_SOCIALES", titre: "Charges sociales / rémunérations", unite: "%", mesure: "taux", valeurN: taux(a.social, a.remun), valeurN1: taux(b.social, b.remun), base: a.remun, montant: a.social, tolerance: tolT, commentaire: "Un taux qui s'écarte de l'exercice précédent signale des cotisations manquantes, un rappel ou un changement de plafond : rapprocher des déclarations sociales." });
  const encoursMoyen = r2((a.emprunts + b.emprunts) / 2);
  if (a.interets > 0 || encoursMoyen > 0) ajouter({ code: "INTERETS", titre: "Intérêts / encours moyen des emprunts", unite: "%", mesure: "taux", valeurN: taux(a.interets, encoursMoyen), valeurN1: null, referenceParametre: null, base: encoursMoyen, montant: a.interets, tolerance: tolT, commentaire: "Taux apparent à comparer aux taux contractuels des emprunts : un taux anormal révèle des intérêts courus oubliés ou un emprunt non comptabilisé." });
  if (a.ca > 0) ajouter({ code: "TVA_COLLECTEE", titre: "TVA collectée / chiffre d'affaires", unite: "%", mesure: "taux", valeurN: taux(a.tvaCollectee, a.ca), valeurN1: taux(b.tvaCollectee, b.ca), referenceParametre: o.tauxTVA ?? null, base: a.ca, montant: a.tvaCollectee, tolerance: tolT, commentaire: "Taux apparent : les ventes exonérées, à l'export ou en franchise font baisser le taux ; à rapprocher des déclarations de TVA." });
  if (a.immoAmortissables > 0) ajouter({ code: "AMORTISSEMENTS", titre: "Dotations aux amortissements / immobilisations amortissables", unite: "%", mesure: "taux", valeurN: taux(a.dotations, a.immoAmortissables), valeurN1: taux(b.dotations, b.immoAmortissables), base: a.immoAmortissables, montant: a.dotations, tolerance: tolT, commentaire: "Un taux moyen en forte baisse peut révéler une dotation omise ; en hausse, un changement de durée ou une dotation en double." });
  if (a.ca > 0) {
    const caTTC = r2(a.ca * (1 + (o.tauxTVA ?? 0) / 100));
    ajouter({ code: "DELAI_CLIENTS", titre: "Délai de recouvrement des clients", unite: "jours", mesure: "jours", valeurN: jours(a.clients, caTTC), valeurN1: jours(b.clients, r2(b.ca * (1 + (o.tauxTVA ?? 0) / 100))), base: caTTC, montant: a.clients, tolerance: tolJ, commentaire: "Un allongement marqué appelle une revue des créances anciennes et de leur dépréciation (balance âgée)." });
  }
  if (a.achats > 0) {
    const achatsTTC = r2(a.achats * (1 + (o.tauxTVA ?? 0) / 100));
    ajouter({ code: "DELAI_FOURNISSEURS", titre: "Délai de paiement des fournisseurs", unite: "jours", mesure: "jours", valeurN: jours(a.fournisseurs, achatsTTC), valeurN1: jours(b.fournisseurs, r2(b.achats * (1 + (o.tauxTVA ?? 0) / 100))), base: achatsTTC, montant: a.fournisseurs, tolerance: tolJ, commentaire: "Un délai qui se raccourcit fortement peut cacher des factures non parvenues non comptabilisées." });
  }
  if (a.ventesMarchandises > 0) ajouter({ code: "MARGE_COMMERCIALE", titre: "Coût d'achat des marchandises vendues / ventes de marchandises", unite: "%", mesure: "taux", valeurN: taux(a.coutMarchandises, a.ventesMarchandises), valeurN1: taux(b.coutMarchandises, b.ventesMarchandises), base: a.ventesMarchandises, montant: a.coutMarchandises, tolerance: 5, commentaire: "Variation du taux de marge : vérifier l'inventaire de clôture, les ventes non facturées et les achats rattachés à l'exercice." });
  return out;
}

// ───────────────────────── Tests sur les écritures ─────────────────────────

export type EcritureTest = { id: string; date: Date; createdAt: Date; journal: string; piece: string | null; libelle: string; origine: string | null; sourceModule: string | null; contrepasseeDe: string | null };
export type LigneTest = { ecritureId: string; compte: string; debit: number; credit: number };

/** Jours fériés à date fixe (les fêtes religieuses à date mobile ne sont pas couvertes). */
export const FERIES_FIXES: Record<string, string[]> = {
  SN: ["01-01", "04-04", "05-01", "08-15", "11-01", "12-25"],
  CI: ["01-01", "05-01", "08-07", "08-15", "11-01", "11-15", "12-25"],
  AUTRE: ["01-01", "05-01", "08-15", "11-01", "12-25"],
};

const LIBELLES_VAGUES = /^(divers|regul|régul|regularisation|régularisation|ajustement|correction|od|op[ée]ration diverse|annulation|a affecter|à affecter|attente|xxx|test)\b/i;

/** Fréquences observées et attendues du premier chiffre (loi de Benford) et écart absolu moyen (MAD). */
export function benford(montants: number[]) {
  const n = montants.filter((m) => m >= 10);
  const obs = Array(9).fill(0) as number[];
  for (const m of n) obs[Number(String(Math.floor(m))[0]) - 1]++;
  const total = n.length;
  const attendu = obs.map((_, i) => Math.log10(1 + 1 / (i + 1)));
  const freq = obs.map((o) => (total ? o / total : 0));
  const mad = total ? freq.reduce((s, f, i) => s + Math.abs(f - attendu[i]), 0) / 9 : 0;
  // Seuils de conformité usuels pour le premier chiffre (Nigrini) : 0,006 / 0,012 / 0,015.
  const conformite = total < 300 ? "ECHANTILLON_INSUFFISANT" : mad <= 0.006 ? "CONFORMITE_ETROITE" : mad <= 0.012 ? "CONFORMITE_ACCEPTABLE" : mad <= 0.015 ? "CONFORMITE_MARGINALE" : "NON_CONFORME";
  return { total, chiffres: obs.map((o, i) => ({ chiffre: i + 1, observe: o, frequence: r2(freq[i] * 100), attendu: r2(attendu[i] * 100) })), mad: Math.round(mad * 10000) / 10000, conformite };
}

export type ResultatTest = { code: string; titre: string; description: string; ecritures: { id: string; montant: number }[] };

const AUTOMATIQUE = new Set(["A_NOUVEAUX", "MODULE", "IMPORT", "RELEVE", "EXTOURNE"]);

/**
 * Tests de sélection des écritures à risque (revue des écritures, approche par les risques de fraude) :
 * dates de week-end ou fériées, saisies après la clôture, mouvements sur capitaux propres, combinaisons
 * inhabituelles, comptes rarement mouvementés, libellés vagues, montants ronds, contrepassations.
 */
export function testsEcritures(ecritures: EcritureTest[], lignes: LigneTest[], o: { fin: Date; pays?: string | null; seuil: number }) {
  const parEcriture = new Map<string, LigneTest[]>();
  for (const l of lignes) { const t = parEcriture.get(l.ecritureId); if (t) t.push(l); else parEcriture.set(l.ecritureId, [l]); }
  const montantDe = (id: string) => r2((parEcriture.get(id) ?? []).reduce((s, l) => s + l.debit, 0));
  const manuelles = ecritures.filter((e) => !AUTOMATIQUE.has(e.origine ?? "") && !(e.sourceModule ?? "").startsWith("AFFECTATION") && parEcriture.has(e.id));
  const feries = new Set(FERIES_FIXES[(o.pays ?? "").toUpperCase()] ?? FERIES_FIXES.AUTRE);
  const seuilMin = Math.max(0, o.seuil);
  const res: ResultatTest[] = [];
  const garder = (code: string, titre: string, description: string, liste: EcritureTest[]) => {
    res.push({ code, titre, description, ecritures: liste.map((e) => ({ id: e.id, montant: montantDe(e.id) })).filter((x) => x.montant >= seuilMin).sort((x, y) => y.montant - x.montant) });
  };

  garder("WEEKEND_FERIE", "Écritures datées un week-end ou un jour férié", "Date comptable un samedi, un dimanche ou un jour férié à date fixe : à rapprocher de la pièce justificative.", manuelles.filter((e) => { const d = e.date.getUTCDay(); const md = e.date.toISOString().slice(5, 10); return d === 0 || d === 6 || feries.has(md); }));

  const finJour = new Date(Date.UTC(o.fin.getUTCFullYear(), o.fin.getUTCMonth(), o.fin.getUTCDate(), 23, 59, 59));
  garder("APRES_CLOTURE", "Écritures saisies après la date de clôture", "Datées dans l'exercice mais enregistrées après sa fin : écritures d'inventaire légitimes ou ajustements de résultat à justifier.", manuelles.filter((e) => e.createdAt > finJour && e.date <= finJour));

  garder("CAPITAUX_PROPRES", "Mouvements sur les capitaux propres", "Écritures touchant le capital, les réserves, le report à nouveau ou le résultat (comptes 10 à 13) hors à-nouveaux et affectation : chaque mouvement doit s'appuyer sur une décision des associés.", manuelles.filter((e) => (parEcriture.get(e.id) ?? []).some((l) => /^1[0-3]/.test(l.compte))));

  garder("COMBINAISONS", "Combinaisons de comptes inhabituelles", "Produit débité contre la trésorerie, ou charge créditée contre la trésorerie : sorties ou entrées d'argent imputées directement en résultat.", manuelles.filter((e) => {
    const t = parEcriture.get(e.id) ?? [];
    const tresoD = t.some((l) => l.compte.startsWith("5") && l.debit > 0), tresoC = t.some((l) => l.compte.startsWith("5") && l.credit > 0);
    return (tresoC && t.some((l) => l.compte.startsWith("7") && l.debit > 0)) || (tresoD && t.some((l) => l.compte.startsWith("6") && l.credit > 0));
  }));

  const usage = new Map<string, Set<string>>();
  for (const e of ecritures) for (const l of parEcriture.get(e.id) ?? []) { const s = usage.get(l.compte); if (s) s.add(e.id); else usage.set(l.compte, new Set([e.id])); }
  const rares = new Set([...usage].filter(([, s]) => s.size <= 2).map(([c]) => c));
  garder("COMPTES_RARES", "Comptes rarement mouvementés", "Comptes utilisés par une ou deux écritures dans l'exercice : imputations inhabituelles ou comptes ouverts pour l'occasion.", manuelles.filter((e) => (parEcriture.get(e.id) ?? []).some((l) => rares.has(l.compte) && !/^[45]/.test(l.compte))));

  garder("LIBELLES_VAGUES", "Libellés vagues", "« Divers », « régularisation », « ajustement », « à affecter »… : l'écriture ne dit pas ce qu'elle enregistre.", manuelles.filter((e) => LIBELLES_VAGUES.test(e.libelle.trim())));

  garder("MONTANTS_RONDS", "Montants ronds", "Montants multiples de 100 000 : estimations ou montants négociés à justifier.", manuelles.filter((e) => { const m = montantDe(e.id); return m >= 100000 && m % 100000 === 0; }));

  const contrepassees = new Set(ecritures.map((e) => e.contrepasseeDe).filter((x): x is string => !!x));
  garder("CONTREPASSATIONS", "Écritures contrepassées", "Écritures annulées par contrepassation : vérifier que l'annulation est justifiée et que l'opération réelle est bien enregistrée.", ecritures.filter((e) => contrepassees.has(e.id)));

  // Priorité : nombre de tests déclenchés, puis montant.
  const score = new Map<string, { tests: string[]; montant: number }>();
  for (const t of res) for (const e of t.ecritures) { const s = score.get(e.id) ?? { tests: [], montant: e.montant }; s.tests.push(t.code); score.set(e.id, s); }
  const priorites = [...score].map(([id, s]) => ({ id, ...s })).sort((x, y) => y.tests.length - x.tests.length || y.montant - x.montant).slice(0, 25);
  return { tests: res, priorites, ecrituresAnalysees: ecritures.length, manuelles: manuelles.length };
}

// ───────────────────────── Ajustements proposés ─────────────────────────

export type LigneAjustement = { compte: string; libelle?: string; debit: number; credit: number };
export type Ajustement = { id: string; libelle: string; nature: "FACTUELLE" | "JUGEMENT" | "EXTRAPOLEE"; statut: "PROPOSE" | "ACCEPTE" | "REFUSE"; lignes: LigneAjustement[] };

export function equilibre(lignes: LigneAjustement[]) {
  const d = r2(lignes.reduce((s, l) => s + (l.debit || 0), 0)), c = r2(lignes.reduce((s, l) => s + (l.credit || 0), 0));
  return { debit: d, credit: c, equilibre: Math.abs(d - c) < 0.005 && d > 0 };
}

/** Incidence d'un ajustement : sur le résultat (classes 6 à 8, + = bénéfice accru) et sur les capitaux propres. */
export function impactAjustement(lignes: LigneAjustement[]) {
  const resultat = r2(lignes.filter((l) => /^[678]/.test(l.compte)).reduce((s, l) => s + (l.credit || 0) - (l.debit || 0), 0));
  const directs = r2(lignes.filter((l) => /^1[0-5]/.test(l.compte)).reduce((s, l) => s + (l.credit || 0) - (l.debit || 0), 0));
  return { resultat, capitauxPropres: r2(resultat + directs) };
}

/** Synthèse : anomalies corrigées, non corrigées (refusées ou en suspens), cumul rapporté au seuil, conclusion proposée. */
export function syntheseAjustements(liste: Ajustement[], seuils: { seuilSignification: number; seuilInsignifiant: number }) {
  const avec = liste.map((a) => ({ ...a, impact: impactAjustement(a.lignes) }));
  const corriges = avec.filter((a) => a.statut === "ACCEPTE");
  const nonCorriges = avec.filter((a) => a.statut !== "ACCEPTE");
  const somme = (t: typeof avec, k: "resultat" | "capitauxPropres") => r2(t.reduce((s, a) => s + a.impact[k], 0));
  const clairementInsignifiants = nonCorriges.filter((a) => seuils.seuilInsignifiant > 0 && Math.abs(a.impact.resultat) < seuils.seuilInsignifiant && Math.abs(a.impact.capitauxPropres) < seuils.seuilInsignifiant).length;
  const cumulResultat = somme(nonCorriges, "resultat");
  const cumulCP = somme(nonCorriges, "capitauxPropres");
  const plusGrand = Math.max(Math.abs(cumulResultat), Math.abs(cumulCP), ...nonCorriges.map((a) => Math.abs(a.impact.resultat)));
  const seuil = seuils.seuilSignification;
  const rapport = seuil > 0 ? r1((plusGrand / seuil) * 100) : null;
  let niveau: "A_FIXER" | "SOUS_SEUIL" | "PROCHE" | "AU_DESSUS" = "A_FIXER", conclusion = "Fixez le seuil de signification (onglet Révision) pour apprécier les anomalies non corrigées.";
  if (seuil > 0) {
    if (plusGrand >= seuil) { niveau = "AU_DESSUS"; conclusion = "Les anomalies non corrigées atteignent ou dépassent le seuil de signification : demander leur correction à la direction ; à défaut, apprécier l'incidence sur l'opinion (réserve)."; }
    else if (plusGrand >= seuil * 0.75) { niveau = "PROCHE"; conclusion = "Les anomalies non corrigées approchent le seuil : le risque que des anomalies non détectées le dépassent n'est plus faible. Envisager des travaux complémentaires ou la correction des anomalies relevées."; }
    else { niveau = "SOUS_SEUIL"; conclusion = "Les anomalies non corrigées restent sous le seuil de signification, prises isolément et en cumul. Les mentionner dans la lettre d'affirmation de la direction."; }
  }
  return {
    corriges: { nombre: corriges.length, resultat: somme(corriges, "resultat"), capitauxPropres: somme(corriges, "capitauxPropres") },
    nonCorriges: { nombre: nonCorriges.length, resultat: cumulResultat, capitauxPropres: cumulCP, clairementInsignifiants },
    rapportSeuil: rapport,
    niveau,
    conclusion,
    ajustements: avec,
  };
}
