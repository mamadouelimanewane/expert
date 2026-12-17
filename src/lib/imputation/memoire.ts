// ─────────────────────────────────────────────────────────────────────────────
// Mémoire d'imputation : ce que le cabinet a validé ou corrigé sur un dossier
// sert à imputer la fois suivante les opérations au même libellé.
//
// Partie pure (testable) : clé d'un libellé, application d'une mémoire à une
// écriture proposée. Rien n'est validé automatiquement : la ligne reste « à
// revoir », mais arrive déjà sur les bons comptes.
// ─────────────────────────────────────────────────────────────────────────────

export type Sens = "entree" | "sortie";

export type Memoire = {
  debitCompte: string;
  debitIntitule: string;
  creditCompte: string;
  creditIntitule: string;
  validations: number;
  corrections: number;
};

const MOTS_VIDES = new Set([
  "de", "du", "des", "la", "le", "les", "l", "d", "a", "au", "aux", "en", "et", "pour", "par", "sur", "vers", "depuis", "avec",
  "ref", "reference", "id", "no", "num", "numero", "n", "transaction", "operation", "paiement", "payement", "transfert", "envoi",
  "recu", "reçu", "fcfa", "xof", "cfa", "frais", "wave", "orange", "money", "om",
]);

/** Clé stable d'un libellé : sans accents, chiffres, références ni mots vides ; 6 mots au plus. */
export function cleLibelle(libelle: string): string {
  const mots = libelle
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b[a-z]*\d[a-z\d]*\b/g, " ")    // codes mêlant lettres et chiffres
    .replace(/\+?\d[\d\s.,:/-]*/g, " ")       // montants, dates, téléphones, références numériques
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((m) => m.length > 1 && !MOTS_VIDES.has(m));
  return mots.slice(0, 6).join(" ");
}

/**
 * Sens d'une écriture de trésorerie, lu sur ses comptes : la classe 5 au
 * crédit est une sortie, au débit une entrée. Les lignes TPE portent le même
 * montant en entrée et en sortie, ces champs ne disent donc rien du sens.
 */
export function sensDepuisComptes(debitCompte: string, creditCompte: string): Sens | null {
  const d5 = debitCompte.startsWith("5"), c5 = creditCompte.startsWith("5");
  if (c5 && !d5) return "sortie";
  if (d5 && !c5) return "entree";
  return null;
}

/** Compte d'attente : rien à apprendre d'une ligne restée en 471. */
export function estAttente(compte: string) {
  return /^47[01]/.test(compte);
}

/** Une mémoire ne s'applique qu'à partir d'une validation, et pas si elle a été plus souvent corrigée que confirmée. */
export function memoireFiable(m: Memoire) {
  return m.validations >= 1 && m.validations >= m.corrections;
}

export function indiceMemoire(m: Memoire) {
  return Math.min(0.95, 0.6 + 0.1 * m.validations);
}

type Ecriture = {
  libelle: string;
  debit: { numero: string; intitule: string };
  credit: { numero: string; intitule: string };
  indice: number;
  justification: string;
  pieceAttendue: boolean;
};

/**
 * Applique la mémoire à une écriture de relevé : seule la contrepartie de la
 * trésorerie change (le débit d'une sortie, le crédit d'une entrée).
 */
export function appliquerMemoire<E extends Ecriture>(e: E, sens: Sens, m: Memoire | undefined): E & { memoire: boolean } {
  if (!m || !memoireFiable(m)) return { ...e, memoire: false };
  const contrepartie = sens === "sortie"
    ? { numero: m.debitCompte, intitule: m.debitIntitule }
    : { numero: m.creditCompte, intitule: m.creditIntitule };
  if (estAttente(contrepartie.numero)) return { ...e, memoire: false };
  const n = m.validations;
  return {
    ...e,
    ...(sens === "sortie" ? { debit: contrepartie } : { credit: contrepartie }),
    indice: Math.max(e.indice, indiceMemoire(m)),
    justification: `Imputation apprise du cabinet (${n} validation${n > 1 ? "s" : ""} sur ce libellé).`,
    // Une charge reste à justifier par une pièce, mais n'est plus « non reconnue ».
    pieceAttendue: e.pieceAttendue,
    memoire: true,
  };
}
