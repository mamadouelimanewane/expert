// ─────────────────────────────────────────────────────────────────────────────
// Agent de relance des pièces manquantes.
//
// Chaque écriture proposée sans justificatif (paiement mobile money non
// reconnu, fournisseur sans facture…) porte la marque [PIÈCE À RÉCLAMER].
// Ce module regroupe ces écritures par client et rédige une relance courte,
// en français simple, listant précisément les paiements concernés : la TPE
// sait quoi photographier, le cabinet n'a plus à courir après les pièces.
// ─────────────────────────────────────────────────────────────────────────────

export const MARQUE_PIECE_A_RECLAMER = "[PIÈCE À RÉCLAMER]";
export const MARQUE_PIECE_RECUE = "[PIÈCE REÇUE]";
export const MAX_PIECES_PAR_MESSAGE = 10;

export type LigneEnAttente = {
  id: string;
  clientId: string;
  date: string; // AAAA-MM-JJ
  libelle: string;
  montant: number;
  imputationNote: string | null;
};

export type PieceAReclamer = { id: string; date: string; libelle: string; montant: number };

export function pieceAReclamer(note: string | null | undefined): boolean {
  return !!note && note.includes(MARQUE_PIECE_A_RECLAMER);
}

/** Retire la marque de relance et trace la réception (jamais de suppression de l'historique). */
export function noteApresReception(note: string | null | undefined, quand: Date): string {
  const base = (note ?? "").replace(MARQUE_PIECE_A_RECLAMER, "").trim();
  return `${base} ${MARQUE_PIECE_RECUE} ${quand.toISOString().slice(0, 10)}`.trim();
}

/** Numéro sénégalais au format international sans « + » (221XXXXXXXXX), ou null s'il est inexploitable. */
export function normaliserTelephoneSN(brut: string | null | undefined): string | null {
  let n = String(brut ?? "").replace(/\D/g, "");
  if (n.startsWith("00")) n = n.slice(2);
  if (/^[37]\d{8}$/.test(n)) n = `221${n}`;
  if (/^221[37]\d{8}$/.test(n)) return n;
  if (/^\d{10,15}$/.test(n) && !n.startsWith("221")) return n; // numéro étranger déjà international
  return null;
}

export function regrouperParClient(lignes: LigneEnAttente[]): Map<string, PieceAReclamer[]> {
  const groupes = new Map<string, PieceAReclamer[]>();
  for (const l of lignes) {
    if (!pieceAReclamer(l.imputationNote)) continue;
    const g = groupes.get(l.clientId) ?? [];
    g.push({ id: l.id, date: l.date, libelle: l.libelle, montant: l.montant });
    groupes.set(l.clientId, g);
  }
  for (const g of groupes.values()) g.sort((a, b) => a.date.localeCompare(b.date) || b.montant - a.montant);
  return groupes;
}

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ")} FCFA`;
const jjmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Message de relance : les plus gros montants d'abord quand la liste est tronquée. */
export function messageRelance(opts: { nomClient: string; nomCabinet: string; pieces: PieceAReclamer[]; lienDepot?: string | null }): string {
  const { nomClient, nomCabinet, pieces, lienDepot } = opts;
  const retenues = pieces.length > MAX_PIECES_PAR_MESSAGE
    ? [...pieces].sort((a, b) => b.montant - a.montant).slice(0, MAX_PIECES_PAR_MESSAGE).sort((a, b) => a.date.localeCompare(b.date))
    : pieces;
  const lignes = retenues.map((p) => `• ${jjmm(p.date)} — ${p.libelle.slice(0, 60)} — ${fcfa(p.montant)}`);
  const reste = pieces.length - retenues.length;
  return [
    `Bonjour ${nomClient},`,
    "",
    `Pour boucler votre comptabilité, il nous manque ${pieces.length > 1 ? `les justificatifs de ${pieces.length} paiements` : "le justificatif d'un paiement"} :`,
    ...lignes,
    ...(reste > 0 ? [`… et ${reste} autre(s) plus petit(s).`] : []),
    "",
    lienDepot ? `Une simple photo de la facture ou du reçu suffit, envoyée en réponse à ce message ou déposée sur votre espace : ${lienDepot}` : "Une simple photo de la facture ou du reçu suffit, envoyée en réponse à ce message.",
    "",
    `Merci — ${nomCabinet}`,
  ].join("\n");
}

/** Lien wa.me pré-rempli : le collaborateur envoie depuis son propre téléphone, sans configuration. */
export function lienWhatsApp(telephone: string, message: string): string {
  return `https://wa.me/${telephone}?text=${encodeURIComponent(message)}`;
}
