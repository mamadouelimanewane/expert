// Calendrier fiscal d'un dossier relié à la comptabilité : pour chaque échéance, l'état de préparation
// (déclaration préparée ou déposée dans le suivi, mois validé ou verrouillé au journal) et une alerte.
export type EtatEcheance = "DEPOSEE" | "PREPAREE" | "A_PREPARER" | "EN_RETARD" | "A_VENIR";
export type EcheanceCalendrier = { code: string; titre: string; type: "TVA" | "IS" | "AUTRE"; periode: string; echeance: Date; etat: EtatEcheance; montant: number | null; brouillons: number; moisVerrouille: boolean | null; source: string };

export function etatEcheance(e: { echeance: Date; declaration: { status: string } | null }, aujourdHui: Date, alerteJours = 15): EtatEcheance {
  const st = e.declaration?.status;
  if (st === "SUBMITTED" || st === "VALIDATED") return "DEPOSEE";
  if (e.echeance.getTime() < aujourdHui.getTime()) return "EN_RETARD";
  if (st === "DRAFT" || st === "PENDING") return "PREPAREE";
  return e.echeance.getTime() - aujourdHui.getTime() <= alerteJours * 86_400_000 ? "A_PREPARER" : "A_VENIR";
}

export const LIBELLES_ETAT: Record<EtatEcheance, string> = { DEPOSEE: "déposée", PREPAREE: "préparée, à déposer", A_PREPARER: "à préparer maintenant", EN_RETARD: "en retard", A_VENIR: "à venir" };
