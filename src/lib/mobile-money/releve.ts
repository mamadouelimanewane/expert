import { lireDate, lireMontant, normaliserEntete } from "@/lib/ohada/migration-ecritures";
import { OHADA_RULES } from "@/lib/ohada/auto-imputation-engine";

// ─────────────────────────────────────────────────────────────────────────────
// Relevé Wave / Orange Money → écritures proposées.
//
// Pour une TPE sénégalaise, le vrai compte bancaire est le mobile money : son
// relevé EST la comptabilité de trésorerie. Ce module lit l'export (CSV ou
// Excel) de l'opérateur, reconnaît les colonnes, détermine le sens de chaque
// mouvement et propose une écriture avec sa justification. Rien n'est
// comptabilisé sans validation (les écritures entrent en PENDING).
//
// Comptes (conventions de Cabinet 360) : 582100 Wave, 582200 Orange Money,
// 631800 frais mobile money, 585100 virements de fonds (dépôt / retrait),
// 701100 ventes, 471000 compte d'attente — une sortie non reconnue y reste
// jusqu'à réception de sa pièce : c'est la liste des pièces à réclamer.
// ─────────────────────────────────────────────────────────────────────────────

export type Operateur = "WAVE" | "ORANGE_MONEY";

export const COMPTE_TRESORERIE: Record<Operateur, { numero: string; intitule: string }> = {
  WAVE: { numero: "582100", intitule: "Mobile Money Wave" },
  ORANGE_MONEY: { numero: "582200", intitule: "Mobile Money Orange Money" },
};
const FRAIS = { numero: "631800", intitule: "Frais sur services mobile money" };
const VIREMENT = { numero: "585100", intitule: "Virements de fonds (dépôts et retraits)" };
const VENTES = { numero: "701100", intitule: "Ventes de marchandises" };
const ATTENTE = { numero: "471000", intitule: "Compte d'attente — pièce à fournir" };

export type ColonnesReleve = {
  date: number; reference: number; libelle: number; type: number;
  contrepartie: number; telephone: number;
  montant: number; debit: number; credit: number; frais: number;
};

export type TransactionMM = {
  ligne: number;
  date: string; // AAAA-MM-JJ
  reference: string;
  libelle: string;
  contrepartie: string;
  sens: "IN" | "OUT";
  montant: number; // toujours positif
  frais: number;
};

export type EcritureProposee = {
  reference: string;
  date: string;
  libelle: string;
  montant: number;
  debit: { numero: string; intitule: string };
  credit: { numero: string; intitule: string };
  indice: number; // 0 à 1 : force de la règle appliquée, jamais une preuve
  justification: string;
  pieceAttendue: boolean; // sortie sans règle : une pièce doit être réclamée
};

export function detecterOperateur(entete: unknown[], nomFichier = ""): Operateur | null {
  const t = `${entete.map(normaliserEntete).join(" ")} ${nomFichier.toLowerCase()}`;
  if (/wave/.test(t)) return "WAVE";
  if (/orange|om\b|orange money/.test(t)) return "ORANGE_MONEY";
  return null;
}

export function detecterColonnes(entete: unknown[]): ColonnesReleve | null {
  const h = entete.map(normaliserEntete);
  const trouver = (...m: RegExp[]) => { for (const r of m) { const i = h.findIndex((c) => r.test(c)); if (i >= 0) return i; } return -1; };
  const c: ColonnesReleve = {
    date: trouver(/^date( et heure| heure| de (la )?transaction| operation)?$/, /^date/, /^timestamp$/),
    reference: trouver(/^(id|identifiant|reference|ref)( de)?( (la )?transaction)?$/, /transaction id/, /^reference/, /^ref/, /^id$/),
    libelle: trouver(/^(description|libelle|motif|details?)$/, /description|libelle|motif/),
    type: trouver(/^type( de transaction| d operation)?$/, /^type/, /^nature/),
    contrepartie: trouver(/^(nom|name)( (de la )?(contrepartie|counterparty|beneficiaire|expediteur|destinataire))?$/, /counterparty name|contrepartie|beneficiaire|destinataire|expediteur|marchand|merchant/),
    telephone: trouver(/telephone|mobile|numero|phone/),
    montant: trouver(/^(montant|amount)( (de la )?transaction)?( fcfa| xof)?$/, /^montant$/, /^amount$/),
    debit: trouver(/^(debit|sortie|retrait|montant debit)$/),
    credit: trouver(/^(credit|entree|montant credit)$/),
    frais: trouver(/^(frais|fee|fees|commission)$/, /frais|fee/),
  };
  if (c.date < 0) return null;
  if (c.montant < 0 && (c.debit < 0 || c.credit < 0)) return null;
  return c;
}

const MOTS_ENTREE = /(recu|reception|received|depot|cash ?in|encaissement|incoming|\bin$)/;
const MOTS_SORTIE = /(envoi|envoye|sent|transfert vers|paiement|achat|retrait|cash ?out|facture|merchant payment|\bout$)/;

/** Normalise les lignes du relevé en transactions. Les lignes illisibles sont rendues à part, jamais ignorées. */
export function lireReleve(lignes: unknown[][], c: ColonnesReleve, premiereLigne = 2): { transactions: TransactionMM[]; rejets: string[] } {
  const transactions: TransactionMM[] = [];
  const rejets: string[] = [];
  // Montants signés dans le fichier : le signe fait foi (positif = entrée).
  const signe = c.montant >= 0 && lignes.some((r) => Array.isArray(r) && (lireMontant(r[c.montant]) ?? 0) < 0);
  lignes.forEach((r, i) => {
    const n = premiereLigne + i;
    if (!Array.isArray(r) || r.every((x) => x === null || x === undefined || String(x).trim() === "")) return;
    const date = lireDate(r[c.date]);
    if (!date) { rejets.push(`Ligne ${n} : date illisible « ${String(r[c.date] ?? "").slice(0, 20)} »`); return; }
    const typeBrut = String(c.type >= 0 ? r[c.type] ?? "" : "").trim();
    const type = normaliserEntete(typeBrut);
    const libelle = String(c.libelle >= 0 ? r[c.libelle] ?? "" : "").trim();
    let montant: number | null = null;
    let sens: "IN" | "OUT" | null = null;
    if (c.montant >= 0) {
      montant = lireMontant(r[c.montant]);
      if (montant !== null) {
        const mots = `${type} ${normaliserEntete(libelle)}`;
        if (montant < 0) { sens = "OUT"; montant = -montant; }
        else if (signe) sens = "IN";
        else if (MOTS_ENTREE.test(mots)) sens = "IN"; // « paiement reçu » est une entrée
        else if (MOTS_SORTIE.test(mots)) sens = "OUT";
      }
    } else {
      const d = lireMontant(r[c.debit]) ?? 0;
      const cr = lireMontant(r[c.credit]) ?? 0;
      if (d > 0 && cr <= 0) { montant = d; sens = "OUT"; }
      else if (cr > 0 && d <= 0) { montant = cr; sens = "IN"; }
    }
    if (montant === null || montant === 0) return; // ligne de solde ou vide
    if (!sens) { rejets.push(`Ligne ${n} : sens du mouvement indéterminé (type « ${type || "?"} »)`); return; }
    const frais = Math.abs(c.frais >= 0 ? lireMontant(r[c.frais]) ?? 0 : 0);
    const contrepartie = [c.contrepartie >= 0 ? r[c.contrepartie] : "", c.telephone >= 0 ? r[c.telephone] : ""].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · ");
    const reference = String(c.reference >= 0 ? r[c.reference] ?? "" : "").trim() || `${date}-${sens}-${Math.round(montant)}-${n}`;
    transactions.push({ ligne: n, date, reference: reference.slice(0, 100), libelle: (libelle || typeBrut || (sens === "IN" ? "Encaissement" : "Paiement")).slice(0, 300), contrepartie: contrepartie.slice(0, 200), sens, montant: Math.round(montant * 100) / 100, frais: Math.round(frais * 100) / 100 });
  });
  return { transactions, rejets };
}

/** Écritures proposées pour une transaction : mouvement principal, puis frais éventuels. */
export function proposerEcritures(t: TransactionMM, operateur: Operateur): EcritureProposee[] {
  const tresorerie = COMPTE_TRESORERIE[operateur];
  const texte = `${t.libelle} ${t.contrepartie}`;
  const texteNorm = normaliserEntete(texte);
  const ecritures: EcritureProposee[] = [];
  const base = { reference: t.reference, date: t.date, libelle: `${t.libelle}${t.contrepartie ? ` — ${t.contrepartie}` : ""}`.slice(0, 300), montant: t.montant };

  if (/(depot|cash ?in|retrait|cash ?out|transfert (vers|depuis) (mon|ma|banque|compte))/.test(texteNorm)) {
    ecritures.push(t.sens === "IN"
      ? { ...base, debit: tresorerie, credit: VIREMENT, indice: 0.8, justification: "Dépôt d'espèces ou transfert interne : virement de fonds, pas une vente.", pieceAttendue: false }
      : { ...base, debit: VIREMENT, credit: tresorerie, indice: 0.8, justification: "Retrait ou transfert interne : virement de fonds, pas une charge.", pieceAttendue: false });
  } else if (t.sens === "IN") {
    ecritures.push({ ...base, debit: tresorerie, credit: VENTES, indice: 0.6, justification: "Encaissement reçu d'un tiers : vente présumée, à confirmer (remboursement ou apport possible).", pieceAttendue: false });
  } else {
    const regle = OHADA_RULES.find((r) => r.compteCredit.startsWith("401") && r.pattern.test(texte));
    if (regle) {
      ecritures.push({ ...base, debit: { numero: regle.compteDebit, intitule: regle.intituleDebit }, credit: tresorerie, indice: regle.confiance, justification: `${regle.categorie} reconnu : ${regle.description}`, pieceAttendue: true });
    } else {
      ecritures.push({ ...base, debit: ATTENTE, credit: tresorerie, indice: 0.3, justification: "Paiement non reconnu : en attente de la pièce justificative (facture ou reçu) à réclamer au client.", pieceAttendue: true });
    }
  }
  if (t.frais > 0) {
    ecritures.push({ reference: `${t.reference}-frais`, date: t.date, libelle: `Frais ${operateur === "WAVE" ? "Wave" : "Orange Money"} — ${t.reference}`, montant: t.frais, debit: FRAIS, credit: tresorerie, indice: 0.95, justification: "Frais prélevés par l'opérateur sur la transaction.", pieceAttendue: false });
  }
  return ecritures;
}
