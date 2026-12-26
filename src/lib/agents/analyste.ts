// ─────────────────────────────────────────────────────────────────────────────
// Agent analyste — moteur pur (sans base de données, sans IA).
//
// L'agent travaille en deux temps :
//   1. il calcule des FAITS chiffrés à partir des écritures validées (chaque fait
//      a un identifiant F1, F2… et une valeur exacte) et en tire des CONSTATS ;
//   2. l'IA rédige une note à partir de ces seuls faits, puis un SUPERVISEUR
//      vérifie que chaque chiffre de la note se retrouve dans les faits.
// Un chiffre que la vérification ne retrouve pas est signalé : la note n'est
// jamais présentée comme fiable si elle contient un chiffre inventé.
// ─────────────────────────────────────────────────────────────────────────────

import { ratios, soldesIntermediaires } from "@/lib/compta/analyse";
import { intituleCompte, racineConnue } from "@/lib/compta/plan";

export type LigneAnalyse = { compte: string; debit: number; credit: number; date: Date; libelle?: string; tiersId?: string | null };
export type Unite = "FCFA" | "%" | "jours" | "nombre";
export type Fait = { id: string; libelle: string; valeur: number; unite: Unite };
export type Niveau = "alerte" | "attention" | "info";
export type Constat = { niveau: Niveau; titre: string; detail: string; faits: string[] };
export type Contexte = { brouillons: number; declarationsEnRetard: number; declarationsSous15Jours: number; demandesEnRetard: number; honorairesImpayes: number };

const mois = (d: Date) => d.toISOString().slice(0, 7);
const r = (n: number) => Math.round(n);
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null);
const fcfa = (n: number) => `${r(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} FCFA`;

type Mois = { mois: string; ventes: number; charges: number; resultat: number; encaissements: number; decaissements: number; tresorerieFin: number };

/** Série mensuelle : chiffre d'affaires (70), charges (6), résultat de gestion, mouvements et solde de trésorerie (5). */
export function serieMensuelle(lignes: LigneAnalyse[]): Mois[] {
  const parMois = new Map<string, Mois>();
  for (const l of lignes) {
    const m = mois(l.date);
    const x = parMois.get(m) ?? { mois: m, ventes: 0, charges: 0, resultat: 0, encaissements: 0, decaissements: 0, tresorerieFin: 0 };
    if (/^70/.test(l.compte)) x.ventes += l.credit - l.debit;
    if (/^6/.test(l.compte)) x.charges += l.debit - l.credit;
    if (/^7/.test(l.compte)) x.resultat += l.credit - l.debit;
    if (/^6/.test(l.compte)) x.resultat -= l.debit - l.credit;
    if (/^5/.test(l.compte)) { x.encaissements += l.debit; x.decaissements += l.credit; }
    parMois.set(m, x);
  }
  const liste = [...parMois.values()].sort((a, b) => a.mois.localeCompare(b.mois));
  let cumul = 0;
  for (const x of liste) { cumul += x.encaissements - x.decaissements; x.tresorerieFin = cumul; }
  return liste.map((x) => ({ ...x, ventes: r(x.ventes), charges: r(x.charges), resultat: r(x.resultat), encaissements: r(x.encaissements), decaissements: r(x.decaissements), tresorerieFin: r(x.tresorerieFin) }));
}

/** Soldes par compte (débit − crédit) sur un ensemble de lignes. */
function soldes(lignes: LigneAnalyse[]) {
  const m = new Map<string, { compte: string; debit: number; credit: number }>();
  for (const l of lignes) { const x = m.get(l.compte) ?? { compte: l.compte, debit: 0, credit: 0 }; x.debit += l.debit; x.credit += l.credit; m.set(l.compte, x); }
  return [...m.values()];
}

/** Faits chiffrés et constats d'un dossier. `maintenant` fixe le mois de référence (dernier mois complet ayant des écritures). */
export function analyserDossier(lignes: LigneAnalyse[], contexte: Contexte, maintenant = new Date()) {
  const faits: Fait[] = [];
  const ajouter = (libelle: string, valeur: number | null, unite: Unite) => { if (valeur === null || !Number.isFinite(valeur)) return null; const id = `F${faits.length + 1}`; faits.push({ id, libelle, valeur: unite === "%" ? Math.round(valeur * 10) / 10 : r(valeur), unite }); return id; };
  const constats: Constat[] = [];
  const serie = serieMensuelle(lignes.filter((l) => l.date <= maintenant));
  if (!serie.length) return { reference: null, serie, faits, constats: [{ niveau: "attention" as Niveau, titre: "Aucune écriture validée", detail: "Le dossier n'a pas encore d'écriture validée : l'analyse démarrera dès la première saisie validée.", faits: [] }] };

  const dernier = serie[serie.length - 1];
  const precedent = serie[serie.length - 2] ?? null;
  const [annee, m] = dernier.mois.split("-");
  const memeMoisN1 = serie.find((x) => x.mois === `${Number(annee) - 1}-${m}`) ?? null;
  const fCA = ajouter(`Chiffre d'affaires de ${dernier.mois}`, dernier.ventes, "FCFA");
  const fCh = ajouter(`Charges de ${dernier.mois}`, dernier.charges, "FCFA");
  const fRes = ajouter(`Résultat de gestion de ${dernier.mois}`, dernier.resultat, "FCFA");
  const fTr = ajouter(`Trésorerie fin ${dernier.mois} (mouvements des comptes 5)`, dernier.tresorerieFin, "FCFA");
  if (precedent) {
    const fCAp = ajouter(`Chiffre d'affaires de ${precedent.mois}`, precedent.ventes, "FCFA");
    const v = pct(dernier.ventes, precedent.ventes);
    const fV = ajouter(`Évolution du chiffre d'affaires ${precedent.mois} → ${dernier.mois}`, v, "%");
    if (v !== null && Math.abs(v) >= 20) constats.push({ niveau: v < 0 ? "attention" : "info", titre: v < 0 ? "Chiffre d'affaires en baisse" : "Chiffre d'affaires en hausse", detail: `${v > 0 ? "+" : ""}${v} % sur un mois (${fcfa(precedent.ventes)} → ${fcfa(dernier.ventes)}).`, faits: [fCA, fCAp, fV].filter(Boolean) as string[] });
  }
  if (memeMoisN1) {
    const fN1 = ajouter(`Chiffre d'affaires de ${memeMoisN1.mois}`, memeMoisN1.ventes, "FCFA");
    const v = pct(dernier.ventes, memeMoisN1.ventes);
    const fV = ajouter(`Évolution du chiffre d'affaires sur un an (${memeMoisN1.mois} → ${dernier.mois})`, v, "%");
    if (v !== null && Math.abs(v) >= 15) constats.push({ niveau: v < 0 ? "attention" : "info", titre: `Sur un an : ${v > 0 ? "+" : ""}${v} %`, detail: `${fcfa(memeMoisN1.ventes)} en ${memeMoisN1.mois} contre ${fcfa(dernier.ventes)} en ${dernier.mois}.`, faits: [fCA, fN1, fV].filter(Boolean) as string[] });
  }
  if (dernier.resultat < 0) constats.push({ niveau: "attention", titre: "Mois déficitaire", detail: `Les charges (${fcfa(dernier.charges)}) dépassent les produits du mois ; résultat de gestion ${fcfa(dernier.resultat)}.`, faits: [fCh, fRes].filter(Boolean) as string[] });
  if (dernier.tresorerieFin < 0) constats.push({ niveau: "alerte", titre: "Trésorerie négative", detail: `Le solde cumulé des comptes de trésorerie est de ${fcfa(dernier.tresorerieFin)} à fin ${dernier.mois}.`, faits: [fTr].filter(Boolean) as string[] });

  // Exercice en cours (année civile du mois de référence) comparé à la même période N-1.
  const ytd = lignes.filter((l) => mois(l.date).startsWith(annee) && mois(l.date) <= dernier.mois);
  const ytdN1 = lignes.filter((l) => mois(l.date).startsWith(String(Number(annee) - 1)) && mois(l.date).slice(5) <= m);
  const sig = soldesIntermediaires(soldes(ytd));
  const fCAy = ajouter(`Chiffre d'affaires cumulé ${annee} (janvier → ${dernier.mois})`, sig.chiffreAffaires, "FCFA");
  const fRNy = ajouter(`Résultat cumulé ${annee}`, sig.resultatNet, "FCFA");
  if (ytdN1.length) {
    const sigN1 = soldesIntermediaires(soldes(ytdN1));
    const fCAn1 = ajouter(`Chiffre d'affaires cumulé ${Number(annee) - 1} sur la même période`, sigN1.chiffreAffaires, "FCFA");
    const v = pct(sig.chiffreAffaires, sigN1.chiffreAffaires);
    ajouter(`Évolution du chiffre d'affaires cumulé sur un an`, v, "%");
    if (v !== null && v <= -10) constats.push({ niveau: "attention", titre: "Activité en retrait sur l'année", detail: `Chiffre d'affaires cumulé ${fcfa(sig.chiffreAffaires)} contre ${fcfa(sigN1.chiffreAffaires)} un an plus tôt (${v} %).`, faits: [fCAy, fCAn1].filter(Boolean) as string[] });
  }
  if (sig.chiffreAffaires > 0) ajouter(`Taux de résultat cumulé ${annee}`, (sig.resultatNet / sig.chiffreAffaires) * 100, "%");

  // Structure (tous exercices jusqu'au mois de référence) : délais et soldes anormaux.
  const toutes = soldes(lignes.filter((l) => mois(l.date) <= dernier.mois));
  const ra = ratios(soldes(ytd.length ? lignes.filter((l) => mois(l.date) <= dernier.mois) : []));
  const fDc = ajouter("Délai moyen de paiement des clients", ra.delaiClientsJours, "jours");
  ajouter("Délai moyen de paiement des fournisseurs", ra.delaiFournisseursJours, "jours");
  if (ra.delaiClientsJours !== null && ra.delaiClientsJours > 90) constats.push({ niveau: "attention", titre: "Clients lents à payer", detail: `Délai moyen estimé à ${ra.delaiClientsJours} jours : relances ou escompte à envisager.`, faits: [fDc].filter(Boolean) as string[] });
  const net = (re: RegExp) => toutes.filter((s) => re.test(s.compte)).reduce((a, s) => a + s.debit - s.credit, 0);
  const attente = net(/^47[0-9]/);
  if (Math.abs(attente) >= 1) { const f = ajouter("Solde des comptes d'attente (47)", attente, "FCFA"); constats.push({ niveau: Math.abs(attente) > 1_000_000 ? "alerte" : "attention", titre: "Comptes d'attente non soldés", detail: `${fcfa(attente)} restent en compte d'attente : à imputer avant la clôture.`, faits: [f].filter(Boolean) as string[] }); }
  const caisse = net(/^57/);
  if (caisse < -1) { const f = ajouter("Solde de caisse", caisse, "FCFA"); constats.push({ niveau: "alerte", titre: "Caisse créditrice", detail: `La caisse affiche ${fcfa(caisse)} : une caisse ne peut pas être négative, il manque des encaissements ou des pièces.`, faits: [f].filter(Boolean) as string[] }); }
  const clientsCrediteurs = toutes.filter((s) => /^411/.test(s.compte) && s.credit - s.debit > 1);
  if (clientsCrediteurs.length) { const f = ajouter("Comptes clients créditeurs", clientsCrediteurs.length, "nombre"); constats.push({ niveau: "info", titre: "Clients créditeurs", detail: `${clientsCrediteurs.length} compte(s) client affichent un solde créditeur (avance ou règlement non lettré).`, faits: [f].filter(Boolean) as string[] }); }
  const fournDebiteurs = toutes.filter((s) => /^401/.test(s.compte) && s.debit - s.credit > 1);
  if (fournDebiteurs.length) { const f = ajouter("Comptes fournisseurs débiteurs", fournDebiteurs.length, "nombre"); constats.push({ niveau: "info", titre: "Fournisseurs débiteurs", detail: `${fournDebiteurs.length} compte(s) fournisseur affichent un solde débiteur (avoir ou paiement non lettré).`, faits: [f].filter(Boolean) as string[] }); }

  // Plus fortes variations de charges et produits : dernier mois face à la moyenne des trois précédents.
  const trois = serie.slice(-4, -1).map((x) => x.mois);
  if (trois.length) {
    const parCompte = new Map<string, { courant: number; avant: number }>();
    for (const l of lignes) {
      if (!/^[67]/.test(l.compte)) continue;
      const mm = mois(l.date);
      const s = /^6/.test(l.compte) ? l.debit - l.credit : l.credit - l.debit;
      const x = parCompte.get(l.compte) ?? { courant: 0, avant: 0 };
      if (mm === dernier.mois) x.courant += s; else if (trois.includes(mm)) x.avant += s / trois.length;
      parCompte.set(l.compte, x);
    }
    const ecarts = [...parCompte.entries()].map(([compte, x]) => ({ compte, ...x, ecart: x.courant - x.avant })).filter((x) => Math.abs(x.ecart) >= Math.max(100_000, Math.abs(x.avant) * 0.5)).sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)).slice(0, 3);
    for (const x of ecarts) {
      const f1 = ajouter(`Compte ${x.compte} (${intituleCompte(x.compte)}) en ${dernier.mois}`, x.courant, "FCFA");
      const f2 = ajouter(`Compte ${x.compte} : moyenne des trois mois précédents`, x.avant, "FCFA");
      constats.push({ niveau: "info", titre: `Variation à expliquer : ${x.compte} ${intituleCompte(x.compte)}`, detail: `${fcfa(x.courant)} ce mois-ci contre ${fcfa(x.avant)} en moyenne sur les trois mois précédents.`, faits: [f1, f2].filter(Boolean) as string[] });
    }
  }

  // Contexte du dossier (hors écritures).
  if (contexte.brouillons) { const f = ajouter("Écritures en brouillon à valider", contexte.brouillons, "nombre"); constats.push({ niveau: "attention", titre: "Écritures à valider", detail: `${contexte.brouillons} écriture(s) en brouillon : les chiffres ci-dessus ne les incluent pas.`, faits: [f].filter(Boolean) as string[] }); }
  if (contexte.declarationsEnRetard) { const f = ajouter("Déclarations en retard", contexte.declarationsEnRetard, "nombre"); constats.push({ niveau: "alerte", titre: "Déclarations en retard", detail: `${contexte.declarationsEnRetard} déclaration(s) ont dépassé leur échéance.`, faits: [f].filter(Boolean) as string[] }); }
  if (contexte.declarationsSous15Jours) { const f = ajouter("Déclarations à déposer sous 15 jours", contexte.declarationsSous15Jours, "nombre"); constats.push({ niveau: "info", titre: "Échéances proches", detail: `${contexte.declarationsSous15Jours} déclaration(s) à déposer dans les 15 jours.`, faits: [f].filter(Boolean) as string[] }); }
  if (contexte.demandesEnRetard) { const f = ajouter("Demandes au client en retard", contexte.demandesEnRetard, "nombre"); constats.push({ niveau: "attention", titre: "Pièces attendues du client", detail: `${contexte.demandesEnRetard} demande(s) au client ont dépassé leur échéance.`, faits: [f].filter(Boolean) as string[] }); }
  if (contexte.honorairesImpayes) { const f = ajouter("Factures d'honoraires échues", contexte.honorairesImpayes, "nombre"); constats.push({ niveau: "info", titre: "Honoraires à relancer", detail: `${contexte.honorairesImpayes} facture(s) d'honoraires échue(s) pour ce dossier.`, faits: [f].filter(Boolean) as string[] }); }

  const ordre: Record<Niveau, number> = { alerte: 0, attention: 1, info: 2 };
  constats.sort((a, b) => ordre[a.niveau] - ordre[b.niveau]);
  return { reference: dernier.mois, serie: serie.slice(-13), faits, constats };
}

// ── Superviseur : vérification des chiffres d'une note rédigée ────────────────

/** Nombres présents dans un texte, en tenant compte des espaces de milliers, des virgules décimales et des « millions ». */
export function nombresDuTexte(texte: string): { brut: string; valeur: number }[] {
  const sansRefs = texte.replace(/\[F\d+\]/g, " ");
  const re = /(-|−)?\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+(?:,\d+)?|(-|−)?\d+(?:[,.]\d+)?/g;
  const sortie: { brut: string; valeur: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(sansRefs))) {
    const brut = m[0].trim();
    const apres = sansRefs.slice(m.index + m[0].length, m.index + m[0].length + 14).toLowerCase();
    let v = Number(brut.replace(/[−]/g, "-").replace(/[\s\u00a0\u202f]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!Number.isFinite(v)) continue;
    if (/^\s*(millions?|mds?|milliards?|m\b)/.test(apres)) v *= /milliard|md/.test(apres) ? 1e9 : 1e6;
    else if (/^\s*(k\b|mille)/.test(apres)) v *= 1e3;
    sortie.push({ brut, valeur: v });
  }
  return sortie;
}

/** Un nombre est « anodin » s'il ne porte pas d'information chiffrée du dossier (année, jour, petit entier, rang). */
function anodin(n: { brut: string; valeur: number }, texte: string) {
  const v = Math.abs(n.valeur);
  if (Number.isInteger(v) && v >= 1990 && v <= 2100 && !/\s/.test(n.brut)) return true; // année
  if (Number.isInteger(v) && v <= 12) return true; // petits entiers : « 3 mois », « 2 dossiers »
  const suite = texte.slice(texte.indexOf(n.brut) + n.brut.length, texte.indexOf(n.brut) + n.brut.length + 8);
  if ([15, 30, 45, 60, 90].includes(v) && /^\s*jours/.test(suite)) return true; // horizons usuels : « sous 15 jours »
  return /^\d{4}-\d{2}/.test(texte.slice(texte.indexOf(n.brut), texte.indexOf(n.brut) + 7));
}

export type Verification = { chiffres: number; retrouves: number; nonRetrouves: string[]; referencesInconnues: string[]; fiable: boolean };

/** Chaque chiffre de la note doit correspondre (à l'arrondi près) à un fait, et chaque référence [Fx] exister. */
export function verifierNote(texte: string, faits: Fait[]): Verification {
  const valeurs = faits.map((f) => f.valeur);
  const proche = (v: number) => valeurs.some((x) => {
    const a = Math.abs(x), b = Math.abs(v);
    if (a === b) return true;
    if (a >= 1000) return Math.abs(a - b) <= Math.max(1, a * 0.005); // arrondi au millier ou en millions
    return Math.abs(a - b) <= 0.15; // pourcentages arrondis
  });
  const nombres = nombresDuTexte(texte).filter((n) => !anodin(n, texte));
  const nonRetrouves = nombres.filter((n) => !proche(n.valeur)).map((n) => n.brut);
  const ids = new Set(faits.map((f) => f.id));
  const referencesInconnues = [...texte.matchAll(/\[(F\d+)\]/g)].map((x) => x[1]).filter((id) => !ids.has(id));
  return { chiffres: nombres.length, retrouves: nombres.length - nonRetrouves.length, nonRetrouves: [...new Set(nonRetrouves)], referencesInconnues: [...new Set(referencesInconnues)], fiable: nonRetrouves.length === 0 && referencesInconnues.length === 0 };
}

/** Note de repli, sans IA : les constats mis en phrases. */
export function noteSansIA(nom: string, reference: string | null, constats: Constat[]): string {
  if (!reference) return `${nom} : aucune écriture validée pour l'instant.`;
  const lignes = constats.length ? constats.map((c) => `- ${c.titre} : ${c.detail}`) : ["- Aucun point d'attention relevé sur ce mois."];
  return `Analyse de ${nom} — mois de référence ${reference}\n\n${lignes.join("\n")}`;
}

// ── Agent planificateur : scénarios de trésorerie ────────────────────────────

export type Scenario = { id: "prudent" | "central" | "volontaire"; titre: string; hypotheses: string[]; soldes: { mois: string; solde: number }[]; premierMoisNegatif: string | null; soldeFinal: number };

const moisSuivant = (m: string, n: number) => { const [a, mm] = m.split("-").map(Number); const d = new Date(Date.UTC(a, mm - 1 + n, 1)); return d.toISOString().slice(0, 7); };

/** Trois trajectoires de trésorerie sur `horizon` mois, à partir des moyennes des trois derniers mois. */
export function scenariosTresorerie(serie: Mois[], horizon = 6, creancesClients = 0, delaiClientsJours: number | null = null): Scenario[] {
  if (!serie.length) return [];
  const derniers = serie.slice(-3);
  const moyEnc = derniers.reduce((s, x) => s + x.encaissements, 0) / derniers.length;
  const moyDec = derniers.reduce((s, x) => s + x.decaissements, 0) / derniers.length;
  const depart = serie[serie.length - 1];
  // Levier « relances clients » : ramener le délai client de 15 jours libère une part des créances, étalée sur trois mois.
  const gainRelances = delaiClientsJours && delaiClientsJours > 15 && creancesClients > 0 ? (creancesClients * 15) / delaiClientsJours : 0;
  const definir = (id: Scenario["id"], titre: string, enc: number, dec: number, bonus: number, hypotheses: string[]): Scenario => {
    let solde = depart.tresorerieFin;
    const soldes: { mois: string; solde: number }[] = [];
    for (let i = 1; i <= horizon; i++) {
      solde += moyEnc * enc - moyDec * dec + (i <= 3 ? bonus / 3 : 0);
      soldes.push({ mois: moisSuivant(depart.mois, i), solde: r(solde) });
    }
    return { id, titre, hypotheses, soldes, premierMoisNegatif: soldes.find((s) => s.solde < 0)?.mois ?? null, soldeFinal: soldes[soldes.length - 1].solde };
  };
  return [
    definir("prudent", "Prudent", 0.9, 1.05, 0, ["Encaissements −10 % par rapport à la moyenne des trois derniers mois", "Décaissements +5 %"]),
    definir("central", "Central", 1, 1, 0, ["Encaissements et décaissements égaux à la moyenne des trois derniers mois"]),
    definir("volontaire", "Volontaire", 1.05, 0.97, gainRelances, ["Encaissements +5 %", "Décaissements −3 % (renégociation, report de dépenses non urgentes)", gainRelances ? `Relances clients : délai réduit de 15 jours, soit environ ${fcfa(gainRelances)} encaissés sur trois mois` : "Pas de levier sur les créances clients (délai inconnu ou déjà court)"]),
  ];
}

// ── Agent de paramétrage : propositions pour le plan et l'imputation ──────────

export type PropositionCompte = { numero: string; intitule: string; utilisations: number; connu: boolean };
export type PropositionRegle = { cle: string; sens: "entree" | "sortie"; compte: string; intitule: string; occurrences: number; constance: number; exemple: string };

const motsCles = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((m) => m.length > 3 && !/^\d+$/.test(m) && !["facture", "achat", "vente", "reglement", "paiement", "virement", "pour", "avec", "mois"].includes(m));

/**
 * Comptes utilisés absents du plan du dossier, et règles d'imputation apprises :
 * un mot-clé de libellé qui mène au même compte de charge ou de produit au moins
 * 3 fois, avec une constance d'au moins 80 %, et pas déjà mémorisé.
 */
export function propositionsParametrage(lignes: LigneAnalyse[], planDossier: Set<string>, memoires: Set<string>) {
  const usage = new Map<string, number>();
  for (const l of lignes) usage.set(l.compte, (usage.get(l.compte) ?? 0) + 1);
  const comptes: PropositionCompte[] = [...usage.entries()].filter(([c]) => !planDossier.has(c)).map(([numero, utilisations]) => ({ numero, intitule: intituleCompte(numero) || numero, utilisations, connu: racineConnue(numero) })).sort((a, b) => b.utilisations - a.utilisations).slice(0, 100);

  const parMot = new Map<string, Map<string, { n: number; exemple: string }>>();
  for (const l of lignes) {
    if (!/^[67]/.test(l.compte) || !l.libelle) continue;
    const sens = /^6/.test(l.compte) ? "sortie" : "entree";
    for (const mot of new Set(motsCles(l.libelle))) {
      const cle = `${mot}|${sens}`;
      const m = parMot.get(cle) ?? new Map();
      const x = m.get(l.compte) ?? { n: 0, exemple: l.libelle };
      x.n++; m.set(l.compte, x); parMot.set(cle, m);
    }
  }
  const regles: PropositionRegle[] = [];
  for (const [cleSens, m] of parMot) {
    const total = [...m.values()].reduce((s, x) => s + x.n, 0);
    const [compte, x] = [...m.entries()].sort((a, b) => b[1].n - a[1].n)[0];
    const constance = x.n / total;
    const [cle, sens] = cleSens.split("|") as [string, "entree" | "sortie"];
    if (x.n >= 3 && constance >= 0.8 && !memoires.has(`${cle}|${sens}`)) regles.push({ cle, sens, compte, intitule: intituleCompte(compte) || compte, occurrences: x.n, constance: Math.round(constance * 100), exemple: x.exemple.slice(0, 80) });
  }
  regles.sort((a, b) => b.occurrences - a.occurrences);
  return { comptes, regles: regles.slice(0, 60) };
}
