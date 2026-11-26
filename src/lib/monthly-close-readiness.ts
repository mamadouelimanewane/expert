export type MonthlyCloseControl = { key: string; status: string; evidence?: string | null };

export type MonthlyCloseReadiness = {
  canRequestReview: boolean;
  completedControls: number;
  totalControls: number;
  locked: boolean;
  pendingEntries: number;
  blockers: { code: "CONTROLS" | "PERIOD" | "ENTRIES"; title: string; count: number; detail: string }[];
};

/** Evidence-based gate used by monthly close preparation and its review API. */
export function evaluateMonthlyCloseReadiness(input: {
  items: readonly MonthlyCloseControl[];
  locked: boolean;
  pendingEntries: number;
}): MonthlyCloseReadiness {
  const controls = input.items.filter((item) => item.key !== "REVIEW");
  const complete = (item: MonthlyCloseControl) =>
    item.status === "DONE" && typeof item.evidence === "string" && item.evidence.trim().length >= 5;
  const completedControls = controls.filter(complete).length;
  const pendingEntries = Math.max(0, input.pendingEntries);
  const blockers: MonthlyCloseReadiness["blockers"] = [];

  if (controls.length === 0 || completedControls < controls.length) {
    blockers.push({
      code: "CONTROLS",
      title: "Contrôles mensuels incomplets",
      count: controls.length === 0 ? 1 : controls.length - completedControls,
      detail: controls.length === 0
        ? "La liste de contrôle mensuelle n’est pas initialisée."
        : `${controls.length - completedControls} contrôle(s) exigent une preuve d’au moins 5 caractères.`,
    });
  }
  if (!input.locked) blockers.push({ code: "PERIOD", title: "Période comptable ouverte", count: 1, detail: "Verrouillez la période après vos contrôles avant de demander la revue." });
  if (pendingEntries > 0) blockers.push({ code: "ENTRIES", title: "Écritures à traiter", count: pendingEntries, detail: `${pendingEntries} écriture(s) sont encore en attente ou approuvées sans export.` });

  return { canRequestReview: blockers.length === 0, completedControls, totalControls: controls.length, locked: input.locked, pendingEntries, blockers };
}
