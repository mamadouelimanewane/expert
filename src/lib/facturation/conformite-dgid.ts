// ─────────────────────────────────────────────────────────────────────────────
// Conformité des factures aux règles de facturation actuelles (DGID, Sénégal).
//
// La facture électronique est prévue par l'article 447 du CGI (loi de
// finances 2025), mais aucun arrêté d'application, portail ni format technique
// n'est publié : il n'existe pas encore de transmission à la DGID. Ce module
// applique donc les règles en vigueur pour une facture classique :
//
// - identité de l'émetteur : raison sociale, NINEA, RCCM, adresse ;
// - identité du client : nom, adresse, et NINEA s'il est assujetti à la TVA ;
// - numéro unique et continu, date d'émission ;
// - détail des prestations (désignation, quantité, prix unitaire) ;
// - TVA : taux légal (18 %, taux réduit 10 %, ou 0 % avec exonération motivée) ;
// - facture non modifiable une fois émise (annulation seulement, numéro
//   conservé), conservée 10 ans.
//
// Module pur : il est appelé par l'API avant toute émission et par l'écran de
// la facture pour afficher ce qui manque.
// ─────────────────────────────────────────────────────────────────────────────

export type StatutFacture = "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "CANCELLED";

export type IdentiteEmetteur = {
  nom?: string | null;
  ninea?: string | null;
  rccm?: string | null;
  adresse?: string | null;
  ville?: string | null;
  pays?: string | null;
};

export type IdentiteClient = {
  nom?: string | null;
  adresse?: string | null;
  ville?: string | null;
  ninea?: string | null;
  ifu?: string | null;
  nif?: string | null;
  subjectToTva?: boolean | null;
};

export type LigneFacture = { designation?: string | null; quantity?: number | null; unitPrice?: number | null };

export type ContenuFacture = {
  taxRate: number;
  notes?: string | null;
  lines?: LigneFacture[] | null;
};

/** Taux de TVA admis au Sénégal : normal 18 %, réduit 10 % (hébergement, restauration), 0 % si exonération. */
export const TAUX_TVA_SENEGAL = [18, 10, 0] as const;

/** Durée légale de conservation des factures (années). */
export const DUREE_CONSERVATION_ANS = 10;

const rempli = (v?: string | null) => typeof v === "string" && v.trim().length > 0;

/** Identifiant fiscal plausible : au moins 7 caractères alphanumériques (NINEA, IFU, NIF). */
export function identifiantFiscalPlausible(v?: string | null): boolean {
  if (!rempli(v)) return false;
  return /^[A-Za-z0-9]{7,20}$/.test(String(v).replace(/[\s.\-/]/g, ""));
}

export function tauxTvaAutorise(taux: number, pays?: string | null): boolean {
  if (!Number.isFinite(taux) || taux < 0 || taux > 100) return false;
  if ((pays ?? "SN").toUpperCase() !== "SN") return true; // autres pays OHADA : taux national laissé au cabinet
  return (TAUX_TVA_SENEGAL as readonly number[]).includes(taux);
}

/** Mentions de l'émetteur manquantes (fiche du cabinet). */
export function manquantsEmetteur(e: IdentiteEmetteur | null | undefined): string[] {
  const m: string[] = [];
  if (!e || !rempli(e.nom)) m.push("Raison sociale du cabinet");
  if (!identifiantFiscalPlausible(e?.ninea)) m.push("NINEA du cabinet");
  if (!rempli(e?.rccm)) m.push("RCCM du cabinet");
  if (!rempli(e?.adresse)) m.push("Adresse du cabinet");
  return m;
}

/** Mentions manquantes avant d'émettre la facture (passage de Brouillon à Envoyée). */
export function manquantsAvantEmission(
  emetteur: IdentiteEmetteur | null | undefined,
  client: IdentiteClient | null | undefined,
  facture: ContenuFacture,
): string[] {
  const m = manquantsEmetteur(emetteur);
  if (!client || !rempli(client.nom)) m.push("Nom ou raison sociale du client");
  if (!client || !(rempli(client.adresse) || rempli(client.ville))) m.push("Adresse du client");
  if (client?.subjectToTva && !(identifiantFiscalPlausible(client.ninea) || identifiantFiscalPlausible(client.ifu) || identifiantFiscalPlausible(client.nif))) {
    m.push("NINEA du client (assujetti à la TVA)");
  }
  const lignes = Array.isArray(facture.lines) ? facture.lines : [];
  if (lignes.length === 0) m.push("Détail des prestations (au moins une ligne)");
  else if (lignes.some((l) => !rempli(l.designation))) m.push("Désignation de chaque prestation");
  if (!tauxTvaAutorise(facture.taxRate, emetteur?.pays)) m.push(`Taux de TVA légal (${TAUX_TVA_SENEGAL.join(", ")} %)`);
  if (facture.taxRate === 0 && !rempli(facture.notes)) m.push("Motif de l'exonération de TVA (dans les notes)");
  return m;
}

const TRANSITIONS: Record<StatutFacture, StatutFacture[]> = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["PAID", "OVERDUE", "CANCELLED"],
  OVERDUE: ["PAID", "CANCELLED"],
  PAID: [],
  CANCELLED: [],
};

/**
 * Une facture émise ne revient jamais en brouillon ; payée ou annulée, elle
 * est définitive. L'annulation conserve le numéro (pas de trou dans la suite) :
 * la correction passe par une nouvelle facture.
 */
export function transitionAutorisee(de: string, vers: string): boolean {
  if (de === vers) return true;
  return (TRANSITIONS[de as StatutFacture] ?? []).includes(vers as StatutFacture);
}

