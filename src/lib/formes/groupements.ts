// Membres et affectation du résultat : GIE et sociétés de personnes (quote-part), coopératives (ristournes).

export type Membre = { id?: string; nom: string; quotePart: number; parts: number; valeurPart: number; partsLiberees: number; dateSortie?: Date | string | null };
const arr = (n: number) => Math.round(n);
export const actifs = <T extends Membre>(m: T[]) => m.filter((x) => !x.dateSortie);

export function controleQuoteParts(membres: Membre[]) {
  const total = Math.round(actifs(membres).reduce((t, m) => t + m.quotePart, 0) * 100) / 100;
  return { total, ok: Math.abs(total - 100) < 0.01, message: Math.abs(total - 100) < 0.01 ? "" : `Les quotes-parts totalisent ${total} % au lieu de 100 %.` };
}

/** Répartition du résultat (bénéfice ou perte) au prorata des quotes-parts ; l'arrondi va au dernier membre. */
export function repartitionQuotePart(resultat: number, membres: Membre[]) {
  const a = actifs(membres);
  const lignes = a.map((m) => ({ nom: m.nom, quotePart: m.quotePart, montant: arr((resultat * m.quotePart) / 100) }));
  const ecart = arr(resultat) - lignes.reduce((t, l) => t + l.montant, 0);
  if (lignes.length && controleQuoteParts(a).ok) lignes[lignes.length - 1].montant += ecart;
  return { lignes, controle: controleQuoteParts(a) };
}

export function capital(membres: Membre[]) {
  const a = actifs(membres);
  const souscrit = a.reduce((t, m) => t + m.parts * m.valeurPart, 0);
  const libere = a.reduce((t, m) => t + Math.min(m.partsLiberees, m.parts) * m.valeurPart, 0);
  return { parts: a.reduce((t, m) => t + m.parts, 0), souscrit: arr(souscrit), libere: arr(libere), nonLibere: arr(souscrit - libere), membres: a.length };
}

export type ParametresCoop = { reservePct: number; tauxInteretParts: number; ristournePct: number };

/**
 * Affectation de l'excédent d'une coopérative selon les statuts : réserves, intérêt aux parts libérées,
 * ristournes au prorata des opérations de chaque coopérateur, report du solde. Un déficit n'est pas réparti.
 */
export function affectationCoop(excedent: number, membres: Membre[], operations: Record<string, number>, p: ParametresCoop) {
  if (excedent <= 0) return { reserve: 0, interets: [], ristournes: [], report: arr(excedent), erreur: excedent < 0 ? "Déficit : à reporter ou imputer sur les réserves selon les statuts, pas de ristourne." : null };
  const a = actifs(membres);
  const reserve = arr((excedent * p.reservePct) / 100);
  const interets = a.map((m) => ({ nom: m.nom, montant: arr(Math.min(m.partsLiberees, m.parts) * m.valeurPart * (p.tauxInteretParts / 100)) }));
  const totalInterets = interets.reduce((t, i) => t + i.montant, 0);
  const apresInterets = excedent - reserve - totalInterets;
  if (apresInterets < 0) return { reserve, interets, ristournes: [], report: 0, erreur: "L'intérêt aux parts dépasse l'excédent disponible après réserves : réduisez le taux." };
  const enveloppe = arr((apresInterets * p.ristournePct) / 100);
  const volume = a.reduce((t, m) => t + (operations[m.id ?? m.nom] ?? 0), 0);
  const ristournes = a.map((m) => ({ nom: m.nom, operations: operations[m.id ?? m.nom] ?? 0, montant: volume ? arr((enveloppe * (operations[m.id ?? m.nom] ?? 0)) / volume) : 0 }));
  const distribue = ristournes.reduce((t, r) => t + r.montant, 0);
  return { reserve, interets, ristournes, report: arr(excedent - reserve - totalInterets - distribue), erreur: volume || enveloppe === 0 ? null : "Aucune opération saisie : les ristournes ne peuvent être calculées." };
}

/** Résultat de l'exercice tiré des écritures : produits (70-79 et HAO 82, 84, 86, 88) moins charges (60-69 et 81, 83, 85, 87, 89). */
export function resultatDepuisEcritures(lignes: { debitCompte: string; creditCompte: string; montant: number }[]) {
  const produit = (c: string) => c.startsWith("7") || /^8[2468]/.test(c);
  const charge = (c: string) => c.startsWith("6") || /^8[13579]/.test(c);
  let produits = 0, charges = 0;
  for (const l of lignes) {
    if (produit(l.creditCompte)) produits += l.montant;
    if (produit(l.debitCompte)) produits -= l.montant;
    if (charge(l.debitCompte)) charges += l.montant;
    if (charge(l.creditCompte)) charges -= l.montant;
  }
  return { produits: arr(produits), charges: arr(charges), resultat: arr(produits - charges) };
}
