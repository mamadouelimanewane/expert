// ─────────────────────────────────────────────────────────────────────────────
// Agent de clôture mensuelle — partie pure et testable.
//
// Il passe un dossier en revue pour un mois donné, comme le ferait le
// collaborateur : ce qui reste à valider, ce qui manque, ce qui dévie, et les
// écritures de fin de mois qu'il faudrait passer (charges à payer, produits à
// recevoir, dotations aux amortissements). Il ne comptabilise rien : il propose,
// le collaborateur valide.
// ─────────────────────────────────────────────────────────────────────────────

export type LigneJournal = {
  date: string; // AAAA-MM-JJ
  montant: number;
  debitCompte: string;
  debitIntitule: string;
  creditCompte: string;
  creditIntitule: string;
  status: string;
  imputationNote?: string | null;
};

export type Immobilisation = {
  libelle: string;
  valeur: number;
  residuelle: number;
  dureeAnnees: number | null;
  miseEnService: string; // AAAA-MM-JJ
  methode: string;
};

export type Controle = { id: string; libelle: string; etat: "ok" | "a_faire" | "info"; detail: string; lien?: string };
export type EcritureProposee = {
  type: "CHARGE_A_PAYER" | "PRODUIT_A_RECEVOIR" | "DOTATION";
  libelle: string;
  montant: number;
  debitCompte: string;
  debitIntitule: string;
  creditCompte: string;
  creditIntitule: string;
  justification: string;
};
export type Ecart = { compte: string; intitule: string; mois: number; moyenne: number; ecartPct: number };

export type ResultatCloture = {
  periode: string;
  avancement: number;
  controles: Controle[];
  propositions: EcritureProposee[];
  ecarts: Ecart[];
};

const arrondi = (n: number) => Math.round(n);
export const moisDe = (date: string) => date.slice(0, 7);

/** Les N mois qui précèdent une période AAAA-MM, du plus ancien au plus récent. */
export function moisPrecedents(periode: string, n: number) {
  const [a, m] = periode.split("-").map(Number);
  const res: string[] = [];
  for (let i = n; i >= 1; i--) {
    const d = new Date(Date.UTC(a, m - 1 - i, 1));
    res.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return res;
}

export function dernierJour(periode: string) {
  const [a, m] = periode.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

const mediane = (v: number[]) => {
  const t = [...v].sort((x, y) => x - y);
  return t.length ? (t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2) : 0;
};

type Totaux = Map<string, { intitule: string; parMois: Map<string, number> }>;

function totauxParCompte(lignes: LigneJournal[], cote: "debit" | "credit", classe: string): Totaux {
  const t: Totaux = new Map();
  for (const l of lignes) {
    if (l.status === "REJECTED") continue;
    const compte = cote === "debit" ? l.debitCompte : l.creditCompte;
    if (!compte.startsWith(classe)) continue;
    const e = t.get(compte) ?? { intitule: cote === "debit" ? l.debitIntitule : l.creditIntitule, parMois: new Map() };
    e.parMois.set(moisDe(l.date), (e.parMois.get(moisDe(l.date)) ?? 0) + l.montant);
    t.set(compte, e);
  }
  return t;
}

/**
 * Comptes récurrents absents du mois : présents au moins `minMois` des 6 mois
 * précédents, absents du mois clôturé. Montant proposé : la médiane.
 */
export function recurrentsManquants(t: Totaux, periode: string, minMois = 4) {
  const precedents = moisPrecedents(periode, 6);
  const res: { compte: string; intitule: string; montant: number; presence: number }[] = [];
  for (const [compte, e] of t) {
    const valeurs = precedents.map((m) => e.parMois.get(m) ?? 0).filter((v) => v > 0);
    if (valeurs.length >= minMois && !(e.parMois.get(periode) ?? 0)) {
      res.push({ compte, intitule: e.intitule, montant: arrondi(mediane(valeurs)), presence: valeurs.length });
    }
  }
  return res.sort((a, b) => b.montant - a.montant);
}

/** Écarts du mois par rapport à la moyenne des 6 mois précédents. */
export function ecartsDuMois(t: Totaux, periode: string, seuil: number): Ecart[] {
  const precedents = moisPrecedents(periode, 6);
  const res: Ecart[] = [];
  for (const [compte, e] of t) {
    const valeurs = precedents.map((m) => e.parMois.get(m) ?? 0);
    const presents = valeurs.filter((v) => v > 0);
    if (presents.length < 3) continue;
    const moyenne = presents.reduce((s, v) => s + v, 0) / presents.length;
    const mois = e.parMois.get(periode) ?? 0;
    if (!mois) continue;
    const ecart = mois - moyenne;
    if (Math.abs(ecart) >= seuil && Math.abs(ecart / moyenne) >= 0.3) {
      res.push({ compte, intitule: e.intitule, mois: arrondi(mois), moyenne: arrondi(moyenne), ecartPct: Math.round((ecart / moyenne) * 100) });
    }
  }
  return res.sort((a, b) => Math.abs(b.mois - b.moyenne) - Math.abs(a.mois - a.moyenne));
}

/** Dotation linéaire du mois pour les biens en service et non encore amortis. */
export function dotationDuMois(immos: Immobilisation[], periode: string) {
  const fin = new Date(`${dernierJour(periode)}T00:00:00Z`);
  let total = 0;
  const details: string[] = [];
  for (const i of immos) {
    if (!i.dureeAnnees || i.dureeAnnees <= 0 || i.methode !== "LINEAIRE") continue;
    const debut = new Date(`${i.miseEnService}T00:00:00Z`);
    if (debut > fin) continue;
    const base = Math.max(0, i.valeur - (i.residuelle || 0));
    const mensuelle = base / (i.dureeAnnees * 12);
    const moisEcoules = (fin.getUTCFullYear() - debut.getUTCFullYear()) * 12 + (fin.getUTCMonth() - debut.getUTCMonth());
    if (moisEcoules >= i.dureeAnnees * 12) continue; // entièrement amorti
    total += mensuelle;
    details.push(i.libelle);
  }
  return { montant: arrondi(total), biens: details.length };
}

export function analyserCloture(p: {
  periode: string;
  lignes: LigneJournal[];
  immobilisations: Immobilisation[];
  piecesAReclamer: number;
  demandesOuvertes: number;
  declarationsEnAttente: { type: string; echeance: string }[];
  periodeVerrouillee: boolean;
  seuilEcart?: number;
}): ResultatCloture {
  const { periode } = p;
  const duMois = p.lignes.filter((l) => moisDe(l.date) === periode && l.status !== "REJECTED");
  const enAttente = duMois.filter((l) => l.status === "PENDING");
  const attente471 = duMois.filter((l) => /^47[01]/.test(l.debitCompte) || /^47[01]/.test(l.creditCompte));
  const total471 = attente471.reduce((s, l) => s + l.montant, 0);

  const charges = totauxParCompte(p.lignes, "debit", "6");
  const produits = totauxParCompte(p.lignes, "credit", "7");
  const seuil = p.seuilEcart ?? 100_000;

  const propositions: EcritureProposee[] = [];
  const fin = dernierJour(periode);
  for (const r of recurrentsManquants(charges, periode)) {
    if (r.compte.startsWith("681")) continue; // les dotations sont traitées à part
    propositions.push({
      type: "CHARGE_A_PAYER", libelle: `Charge à payer ${r.intitule} — ${periode}`, montant: r.montant,
      debitCompte: r.compte, debitIntitule: r.intitule, creditCompte: "408100", creditIntitule: "Fournisseurs, factures non parvenues",
      justification: `Compte mouvementé ${r.presence} mois sur les 6 précédents et absent en ${periode} ; montant habituel (médiane) au ${fin}.`,
    });
  }
  for (const r of recurrentsManquants(produits, periode)) {
    propositions.push({
      type: "PRODUIT_A_RECEVOIR", libelle: `Produit à recevoir ${r.intitule} — ${periode}`, montant: r.montant,
      debitCompte: "418100", debitIntitule: "Clients, factures à établir", creditCompte: r.compte, creditIntitule: r.intitule,
      justification: `Produit facturé ${r.presence} mois sur les 6 précédents et absent en ${periode} : facture à établir ?`,
    });
  }
  const dotationPassee = duMois.some((l) => l.debitCompte.startsWith("681"));
  const dot = dotationDuMois(p.immobilisations, periode);
  if (!dotationPassee && dot.montant > 0) {
    propositions.push({
      type: "DOTATION", libelle: `Dotation aux amortissements — ${periode}`, montant: dot.montant,
      debitCompte: "681300", debitIntitule: "Dotations aux amortissements des immobilisations corporelles",
      creditCompte: "284000", creditIntitule: "Amortissements du matériel",
      justification: `Dotation linéaire mensuelle de ${dot.biens} bien(s) en service, non encore passée ce mois-ci.`,
    });
  }

  const controles: Controle[] = [
    { id: "validation", libelle: "Écritures validées", etat: enAttente.length ? "a_faire" : "ok", detail: enAttente.length ? `${enAttente.length} écriture(s) du mois en attente de validation.` : "Toutes les écritures du mois sont examinées.", lien: "/comptabilite/revue-imputations" },
    { id: "attente", libelle: "Compte d’attente soldé", etat: attente471.length ? "a_faire" : "ok", detail: attente471.length ? `${attente471.length} ligne(s) au compte d’attente pour ${arrondi(total471).toLocaleString("fr-FR")} FCFA.` : "Aucune ligne au compte d’attente.", lien: "/comptabilite/revue-imputations" },
    { id: "pieces", libelle: "Pièces justificatives reçues", etat: p.piecesAReclamer ? "a_faire" : "ok", detail: p.piecesAReclamer ? `${p.piecesAReclamer} pièce(s) encore à réclamer au client.` : "Aucune pièce en attente.", lien: "/comptabilite/pieces-a-reclamer" },
    { id: "demandes", libelle: "Demandes au client traitées", etat: p.demandesOuvertes ? "a_faire" : "ok", detail: p.demandesOuvertes ? `${p.demandesOuvertes} demande(s) ouverte(s) sur ce dossier.` : "Aucune demande ouverte.", lien: "/demandes" },
    { id: "regularisations", libelle: "Écritures de fin de mois", etat: propositions.length ? "a_faire" : "ok", detail: propositions.length ? `${propositions.length} écriture(s) de régularisation proposée(s).` : "Aucune régularisation détectée." },
    { id: "declarations", libelle: "Déclarations du mois", etat: p.declarationsEnAttente.length ? "a_faire" : "ok", detail: p.declarationsEnAttente.length ? p.declarationsEnAttente.map((d) => `${d.type} (échéance ${d.echeance})`).join(", ") : "Aucune déclaration en attente pour ce mois." , lien: "/fiscalite" },
    { id: "verrou", libelle: "Période verrouillée", etat: p.periodeVerrouillee ? "ok" : "info", detail: p.periodeVerrouillee ? "La période est close." : "À verrouiller une fois tous les points traités.", lien: "/comptabilite/cloture-mensuelle" },
  ];
  const aFaire = controles.filter((c) => c.etat !== "info");
  const avancement = aFaire.length ? Math.round((aFaire.filter((c) => c.etat === "ok").length / aFaire.length) * 100) : 100;

  return { periode, avancement, controles, propositions, ecarts: ecartsDuMois(new Map([...charges, ...produits]), periode, seuil).slice(0, 15) };
}
