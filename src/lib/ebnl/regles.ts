// Règles pures pour les entités à but non lucratif (associations, ONG,
// fondations, projets de développement) tenues selon le SYCEBNL de l'OHADA.
// Aucun numéro de compte n'est imposé ici : le suivi se fait par projet et
// par rubrique budgétaire, à partir des écritures que le cabinet y rattache.

export type LigneBudget = { rubrique: string; libelle: string; montant: number };
export type EcritureProjet = { montant: number; debitCompte: string; creditCompte: string; rubrique: string | null; date: string };
export type Don = { montant: number; devise: string; nature: string; origine: string; affecte: boolean; projetId: string | null; date: Date | string; donateur: string; qualite: string };

/** Une écriture est une dépense du projet quand elle débite une charge (classe 6) ou une immobilisation (classe 2). */
export const estDepense = (e: { debitCompte: string }) => /^[26]/.test(e.debitCompte);

export type SuiviRubrique = { rubrique: string; libelle: string; budget: number; realise: number; reste: number; taux: number; depassement: boolean };

/** Budget contre réalisé, rubrique par rubrique, plus les dépenses non rattachées à une rubrique du budget. */
export function budgetContreRealise(lignes: LigneBudget[], ecritures: EcritureProjet[]) {
  const depenses = ecritures.filter(estDepense);
  const parRubrique = new Map<string, number>();
  for (const e of depenses) { const r = e.rubrique || "—"; parRubrique.set(r, (parRubrique.get(r) ?? 0) + e.montant); }
  const suivi: SuiviRubrique[] = lignes.map((l) => {
    const realise = parRubrique.get(l.rubrique) ?? 0;
    return { rubrique: l.rubrique, libelle: l.libelle, budget: l.montant, realise, reste: l.montant - realise, taux: l.montant > 0 ? realise / l.montant : 0, depassement: realise > l.montant };
  });
  const connues = new Set(lignes.map((l) => l.rubrique));
  const horsBudget = [...parRubrique.entries()].filter(([r]) => !connues.has(r)).map(([rubrique, montant]) => ({ rubrique, montant }));
  const budget = lignes.reduce((s, l) => s + l.montant, 0);
  const realise = depenses.reduce((s, e) => s + e.montant, 0);
  return { suivi, horsBudget, total: { budget, realise, reste: budget - realise, taux: budget > 0 ? realise / budget : 0 } };
}

/** Fonds affectés à un projet : dons et subventions reçus, dépenses imputées, solde à reporter. */
export function fondsAffectes(dons: Don[], depensesProjet: number, tauxChange = 1) {
  const recus = dons.filter((d) => d.affecte).reduce((s, d) => s + d.montant * (d.devise === "XOF" ? 1 : tauxChange), 0);
  return { recus, employes: depensesProjet, aReporter: recus - depensesProjet };
}

export const SEUIL_ESPECES_VIGILANCE = 1_000_000; // FCFA, seuil interne d'alerte, à ajuster par le cabinet

export type Alerte = { niveau: "ELEVE" | "MOYEN"; message: string };

/** Points de vigilance (anti-blanchiment) sur le registre des donateurs. */
export function vigilanceDons(dons: Don[], seuilEspeces = SEUIL_ESPECES_VIGILANCE): Alerte[] {
  const a: Alerte[] = [];
  const fcfa = (d: Don) => d.montant; // montants saisis en FCFA pour les espèces
  for (const d of dons) {
    if (d.nature === "ESPECES" && fcfa(d) >= seuilEspeces) a.push({ niveau: "ELEVE", message: `Don en espèces de ${Math.round(d.montant).toLocaleString("fr-FR")} ${d.devise} de « ${d.donateur} » : vérifier l'origine des fonds et l'identité du donateur.` });
    if (d.qualite === "ANONYME" && d.montant >= seuilEspeces / 2) a.push({ niveau: "MOYEN", message: `Don anonyme de ${Math.round(d.montant).toLocaleString("fr-FR")} ${d.devise} : documenter les raisons et la procédure d'acceptation.` });
  }
  const etrangers = dons.filter((d) => d.origine === "ETRANGERE");
  if (etrangers.length) a.push({ niveau: "MOYEN", message: `${etrangers.length} financement(s) d'origine étrangère : conserver conventions, preuves de virement et identification des bailleurs.` });
  return a;
}

/** Registre des donateurs au format CSV (séparateur point-virgule, lisible dans Excel). */
export function registreCsv(dons: (Don & { numero: number; objet?: string | null })[]): string {
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const tete = ["N°", "Date", "Donateur", "Qualité", "Origine", "Nature", "Montant", "Devise", "Affecté", "Objet"].join(";");
  const lignes = dons.map((d) => [d.numero, new Date(d.date).toISOString().slice(0, 10), q(d.donateur), d.qualite, d.origine, d.nature, String(d.montant).replace(".", ","), d.devise, d.affecte ? "Oui" : "Non", q(d.objet)].join(";"));
  return "\uFEFF" + [tete, ...lignes].join("\r\n");
}

/** Montant dans la devise du bailleur, pour le rapport financier de la convention. */
export const versDevise = (fcfa: number, tauxChange: number) => (tauxChange > 0 ? fcfa / tauxChange : fcfa);

export const RUBRIQUES_TYPES: LigneBudget[] = [
  { rubrique: "PERS", libelle: "Personnel du projet", montant: 0 },
  { rubrique: "ACT", libelle: "Activités et prestations", montant: 0 },
  { rubrique: "EQUIP", libelle: "Équipements", montant: 0 },
  { rubrique: "DEPL", libelle: "Déplacements et missions", montant: 0 },
  { rubrique: "FONC", libelle: "Fonctionnement", montant: 0 },
  { rubrique: "SUIVI", libelle: "Suivi, évaluation et audit", montant: 0 },
];
