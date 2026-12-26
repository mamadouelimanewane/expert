// Alertes sur les contrats du personnel : fin de CDD, fin de période d'essai, fiche incomplète. Fonction pure.

export type FicheContrat = { typeContrat: string | null; dateEmbauche: Date | null; dateFinContrat: Date | null; finPeriodeEssai: Date | null; dateSortie: Date | null };

export function alertesContrat(f: FicheContrat | null, aujourdhui = new Date(), horizonJours = 45) {
  const a: { niveau: "info" | "attention" | "urgent"; message: string }[] = [];
  if (!f) return [{ niveau: "info" as const, message: "Aucune fiche salarié rattachée." }];
  if (f.dateSortie && f.dateSortie <= aujourdhui) return [{ niveau: "info" as const, message: `Sorti(e) le ${f.dateSortie.toLocaleDateString("fr-FR")}.` }];
  const jours = (d: Date) => Math.ceil((d.getTime() - aujourdhui.getTime()) / 86400000);
  if (!f.typeContrat) a.push({ niveau: "info", message: "Type de contrat non renseigné." });
  if (!f.dateEmbauche) a.push({ niveau: "info", message: "Date d'embauche non renseignée (ancienneté et congés non calculables)." });
  if (f.typeContrat === "CDD" && !f.dateFinContrat) a.push({ niveau: "attention", message: "CDD sans date de fin." });
  if (f.dateFinContrat) {
    const j = jours(f.dateFinContrat);
    if (j < 0) a.push({ niveau: "urgent", message: `Contrat échu depuis ${-j} jour(s) sans sortie enregistrée : renouvellement, transformation ou sortie à régulariser.` });
    else if (j <= horizonJours) a.push({ niveau: j <= 15 ? "urgent" : "attention", message: `Fin de contrat dans ${j} jour(s) (${f.dateFinContrat.toLocaleDateString("fr-FR")}).` });
  }
  if (f.finPeriodeEssai) {
    const j = jours(f.finPeriodeEssai);
    if (j >= 0 && j <= horizonJours) a.push({ niveau: j <= 10 ? "urgent" : "attention", message: `Fin de période d'essai dans ${j} jour(s) : confirmer ou rompre avant le ${f.finPeriodeEssai.toLocaleDateString("fr-FR")}.` });
  }
  return a;
}
