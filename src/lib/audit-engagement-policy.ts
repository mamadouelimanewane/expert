type AuditEngagementState = {
  acceptanceStatus: string;
  acceptanceRationale: string | null;
  independenceStatus: string;
  independenceRationale: string | null;
} | null;

/** Préalables bloquants avant la documentation ou la revue des travaux d'audit. */
export function auditEngagementBlockers(assessment: AuditEngagementState): string[] {
  const blockers = [];
  if (!assessment || assessment.acceptanceStatus !== "ACCEPTED") {
    blockers.push(assessment?.acceptanceStatus === "DECLINED"
      ? `Acceptation refusée : ${assessment.acceptanceRationale ?? "motif non renseigné"}`
      : "Acceptation de la mission non validée.");
  }
  if (!assessment || assessment.independenceStatus !== "CLEAR") {
    blockers.push(assessment?.independenceStatus === "CONFLICT"
      ? `Conflit d’indépendance déclaré : ${assessment.independenceRationale ?? "motif non renseigné"}`
      : "Indépendance non confirmée comme claire.");
  }
  return blockers;
}
