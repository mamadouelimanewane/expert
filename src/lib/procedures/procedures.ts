// ─────────────────────────────────────────────────────────────────────────────
// Procédures du cabinet : des routines que le cabinet décrit lui-même, par
// exemple « chaque 5 du mois, préparer les relances de pièces manquantes ».
// Les agents les exécutent à l'heure dite ; elles préparent le travail
// (messages prêts à envoyer, recalculs, alertes) mais n'envoient rien seules.
// Chaque passage est journalisé, action par action.
// ─────────────────────────────────────────────────────────────────────────────

export const ACTIONS = {
  RELANCE_PIECES: { libelle: "Préparer les relances de pièces manquantes", detail: "Un message WhatsApp prêt par client, listant les paiements sans justificatif.", lien: "/comptabilite/pieces-a-reclamer" },
  RELANCE_HONORAIRES: { libelle: "Préparer les relances d'honoraires impayés", detail: "Un message par client selon le niveau de relance dû.", lien: "/billing/recouvrement" },
  RAPPEL_ECHEANCES: { libelle: "Préparer les rappels d'échéances aux clients", detail: "Déclarations proches et factures échues, un message par client.", lien: "/clients/rappels" },
  CLOTURE_CONTINUE: { libelle: "Recalculer la clôture en continu", detail: "État « prêt à clôturer » de chaque dossier pour le mois en cours.", lien: "/comptabilite/cloture-continue" },
  SIGNAUX_PORTEFEUILLE: { libelle: "Faire le point sur les signaux du portefeuille", detail: "Trésorerie, TVA anormale, clients qui ne répondent plus.", lien: "/bi" },
} as const;

export type CodeAction = keyof typeof ACTIONS;
export const CODES_ACTIONS = Object.keys(ACTIONS) as CodeAction[];

export type ActionJournal = { clientId?: string | null; client?: string | null; description: string; lien?: string | null };
export type JournalProcedure = { procedureId: string; nom: string; action: CodeAction; actions: ActionJournal[]; resume: string; at: string };

/** Prochain passage, à 7 h UTC : le jour J du mois (1 à 28) ou de la semaine (1 = lundi). */
export function prochainLancement(frequence: string, jour: number, depuis = new Date()): Date {
  if (frequence === "HEBDOMADAIRE") {
    const cible = ((Math.max(1, Math.min(7, jour)) % 7) + 7) % 7; // 0 = dimanche
    const d = new Date(Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth(), depuis.getUTCDate(), 7));
    let ecart = (cible - d.getUTCDay() + 7) % 7;
    if (ecart === 0 && d <= depuis) ecart = 7;
    d.setUTCDate(d.getUTCDate() + ecart);
    return d;
  }
  const j = Math.max(1, Math.min(28, jour));
  const ceMois = new Date(Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth(), j, 7));
  return ceMois > depuis ? ceMois : new Date(Date.UTC(depuis.getUTCFullYear(), depuis.getUTCMonth() + 1, j, 7));
}

export function verifierProcedure(p: { nom?: string; action?: string; frequence?: string; jour?: number }): string[] {
  const e: string[] = [];
  if (!p.nom || p.nom.trim().length < 3) e.push("Donnez un nom à la procédure.");
  if (!p.action || !CODES_ACTIONS.includes(p.action as CodeAction)) e.push("Action inconnue.");
  if (p.frequence !== "HEBDOMADAIRE" && p.frequence !== "MENSUELLE") e.push("Fréquence : hebdomadaire ou mensuelle.");
  const j = Number(p.jour);
  if (!Number.isInteger(j) || j < 1 || j > (p.frequence === "HEBDOMADAIRE" ? 7 : 28)) e.push(p.frequence === "HEBDOMADAIRE" ? "Jour de la semaine entre 1 (lundi) et 7 (dimanche)." : "Jour du mois entre 1 et 28.");
  return e;
}

const JOURS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export function libelleDeclencheur(frequence: string, jour: number) {
  return frequence === "HEBDOMADAIRE" ? `chaque ${JOURS[jour] ?? "semaine"}` : `le ${jour === 1 ? "1er" : jour} de chaque mois`;
}
