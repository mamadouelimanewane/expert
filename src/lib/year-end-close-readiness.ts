export type CloseChecklistItem = { status: string; evidence?: string | null };

export type CloseReadinessInput = {
  items: readonly CloseChecklistItem[];
  lockedPeriods: number;
  totalPeriods?: number;
  pendingEntries: number;
};

export type CloseReadinessBlocker = {
  code: "CHECKLIST" | "PERIODS" | "JOURNALS";
  title: string;
  count: number;
  detail: string;
};

export type CloseReadiness = {
  canClose: boolean;
  completionPercent: number;
  blockers: CloseReadinessBlocker[];
  completedChecklistItems: number;
  totalChecklistItems: number;
  lockedPeriods: number;
  totalPeriods: number;
  pendingEntries: number;
};

/**
 * Shared, deterministic close gate for the annual-close API and its UI.
 * No accounting entry is created or approved by this calculation.
 */
export function evaluateYearEndCloseReadiness(input: CloseReadinessInput): CloseReadiness {
  const totalChecklistItems = input.items.length;
  const completedChecklistItems = input.items.filter((item) => item.status === "DONE" && typeof item.evidence === "string" && item.evidence.trim().length >= 5).length;
  const totalPeriods = input.totalPeriods ?? 12;
  const lockedPeriods = Math.max(0, Math.min(totalPeriods, input.lockedPeriods));
  const pendingEntries = Math.max(0, input.pendingEntries);
  const blockers: CloseReadinessBlocker[] = [];

  if (totalChecklistItems === 0 || completedChecklistItems < totalChecklistItems) {
    const count = totalChecklistItems === 0 ? 1 : totalChecklistItems - completedChecklistItems;
    blockers.push({
      code: "CHECKLIST",
      title: "Contrôles et preuves de clôture incomplets",
      count,
      detail: totalChecklistItems === 0
        ? "La liste de contrôle de l’exercice n’est pas initialisée."
        : `${count} contrôle(s) doivent être terminés avec une référence de preuve d’au moins 5 caractères.`,
    });
  }

  if (lockedPeriods < totalPeriods) {
    const count = totalPeriods - lockedPeriods;
    blockers.push({
      code: "PERIODS",
      title: "Périodes comptables encore ouvertes",
      count,
      detail: `${count} période(s) sur ${totalPeriods} ne sont pas verrouillées.`,
    });
  }

  if (pendingEntries > 0) {
    blockers.push({
      code: "JOURNALS",
      title: "Écritures à valider ou exporter",
      count: pendingEntries,
      detail: `${pendingEntries} écriture(s) restent en attente de validation ou d’export.`,
    });
  }

  return {
    canClose: blockers.length === 0,
    completionPercent: totalChecklistItems === 0 ? 0 : Math.round((completedChecklistItems / totalChecklistItems) * 100),
    blockers,
    completedChecklistItems,
    totalChecklistItems,
    lockedPeriods,
    totalPeriods,
    pendingEntries,
  };
}
