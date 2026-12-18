// ─────────────────────────────────────────────────────────────────────────────
// Confirmations externes (ISA 505) : le commissaire aux comptes interroge
// directement la banque, le client, le fournisseur ou l'avocat de l'entité
// auditée. Le tiers reçoit un lien personnel, indique le solde qu'il constate
// à la date d'arrêté (ou confirme celui qui lui est soumis) et peut joindre
// son relevé. La réponse arrive directement au cabinet, sans passer par
// l'entité auditée, et son empreinte la scelle.
// ─────────────────────────────────────────────────────────────────────────────

export const TYPES_CONFIRMATION = {
  BANQUE: { libelle: "Banque", objet: "soldes des comptes, emprunts, garanties et engagements", compte: "52" },
  CLIENT: { libelle: "Client", objet: "solde du compte client", compte: "411" },
  FOURNISSEUR: { libelle: "Fournisseur", objet: "solde du compte fournisseur", compte: "401" },
  AVOCAT: { libelle: "Avocat / conseil", objet: "litiges, contentieux et honoraires en cours", compte: null },
  AUTRE: { libelle: "Autre tiers", objet: "solde ou engagement", compte: null },
} as const;
export type TypeConfirmation = keyof typeof TYPES_CONFIRMATION;

export const DELAI_RELANCE_JOURS = 7;
export const RELANCES_MAX = 3;
/** Écart toléré entre le solde attendu et le solde confirmé (arrondis). */
export const TOLERANCE = 1;

export type Issue = "CONFIRMEE" | "ECART";

/** Classe la réponse : confirmée si les soldes concordent (ou s'il n'y avait rien à comparer). */
export function issueReponse(soldeAttendu: number | null | undefined, soldeConfirme: number | null | undefined, desaccord: boolean): Issue {
  if (desaccord) return "ECART";
  if (soldeAttendu == null || soldeConfirme == null) return "CONFIRMEE";
  return Math.abs(soldeAttendu - soldeConfirme) <= TOLERANCE ? "CONFIRMEE" : "ECART";
}

export function relanceDue(d: { statut: string; envoyeeAt: Date | string | null; derniereRelanceAt: Date | string | null; relances: number }, maintenant = new Date()): boolean {
  if (d.statut !== "ENVOYEE" || d.relances >= RELANCES_MAX || !d.envoyeeAt) return false;
  const depuis = new Date(d.derniereRelanceAt ?? d.envoyeeAt).getTime();
  return maintenant.getTime() - depuis >= DELAI_RELANCE_JOURS * 86_400_000;
}

export function texteDemande(p: { type: TypeConfirmation; cabinet: string; entite: string; dateArrete: string; soldeAttendu: number | null; message?: string | null; lien: string }): { sujet: string; corps: string } {
  const t = TYPES_CONFIRMATION[p.type];
  const date = new Date(p.dateArrete).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const solde = p.soldeAttendu != null ? `\nSelon les livres de ${p.entite}, ce solde s'élève à ${Math.round(p.soldeAttendu).toLocaleString("fr-FR")} FCFA. Merci de le confirmer ou d'indiquer le montant que vous constatez.` : "\nMerci d'indiquer le solde que vous constatez à cette date.";
  return {
    sujet: `Demande de confirmation — ${p.entite} au ${date}`,
    corps: `Madame, Monsieur,\n\nDans le cadre de sa mission d'audit des comptes de ${p.entite}, et avec l'autorisation de celle-ci, ${p.cabinet} vous prie de confirmer directement les informations suivantes au ${date} : ${t.objet}.${solde}${p.message ? `\n\n${p.message}` : ""}\n\nRépondez en ligne sur ce lien personnel (aucun compte à créer) : ${p.lien}\n\nVotre réponse est transmise directement au cabinet. Merci de ne pas la communiquer à ${p.entite}.\n\nAvec nos remerciements,\n${p.cabinet}`,
  };
}

/** Solde d'un compte (ou d'un préfixe) dans les écritures, à une date d'arrêté. Débit positif. */
export function soldeCompte(lignes: { date: string; montant: number; debitCompte: string; creditCompte: string }[], compte: string, dateArrete: string): number {
  let s = 0;
  for (const l of lignes) {
    if (l.date > dateArrete) continue;
    if (l.debitCompte.startsWith(compte)) s += l.montant;
    if (l.creditCompte.startsWith(compte)) s -= l.montant;
  }
  return Math.round(s);
}
