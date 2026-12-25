// Rentabilité par dossier : honoraires prévus (lettre de mission), temps passé valorisé au coût interne,
// honoraires facturés et encaissés, avancement de la tenue, et facturation à l'avancement proposée.
const r = (n: number) => Math.round(n);

export function rentabiliteDossier(p: {
  honorairesPrevus: number; // lettres de mission signées de l'année (HT)
  heures: number; coutTemps: number; heuresSansCout: number;
  factureHT: number; encaisseTTC: number;
  avancement: number; // 0 à 1
}) {
  const avancement = Math.min(1, Math.max(0, p.avancement));
  const aFacturer = p.honorairesPrevus > 0 ? Math.max(0, r(p.honorairesPrevus * avancement - p.factureHT)) : 0;
  const marge = r(p.factureHT - p.coutTemps);
  const tauxRealisation = p.honorairesPrevus > 0 && p.coutTemps > 0 ? Math.round((p.honorairesPrevus * avancement / p.coutTemps) * 100) / 100 : null;
  const alertes: string[] = [];
  if (p.honorairesPrevus === 0 && (p.heures > 0 || p.factureHT > 0)) alertes.push("Aucune lettre de mission signée cette année.");
  if (p.honorairesPrevus > 0 && p.coutTemps > p.honorairesPrevus) alertes.push("Le temps passé dépasse déjà les honoraires prévus : renégocier ou facturer un complément.");
  if (aFacturer > 0) alertes.push(`Avancement ${Math.round(avancement * 100)} % : ${aFacturer.toLocaleString("fr-FR")} FCFA HT à facturer.`);
  if (p.heuresSansCout > 0) alertes.push(`${p.heuresSansCout} h saisies par des collaborateurs sans coût horaire : marge sous-estimée.`);
  return { avancement: Math.round(avancement * 100), aFacturer, marge, tauxRealisation, resteAEncaisser: r(Math.max(0, p.factureHT * 1.18 - p.encaisseTTC)), alertes };
}

/** Avancement de la tenue : part des mois de l'exercice verrouillés (révisés), complétée par les cycles du dossier de révision validés. */
export function avancementTenue(moisVerrouilles: number, moisExercice: number, cyclesValides: number, cyclesTotal: number) {
  const tenue = moisExercice ? moisVerrouilles / moisExercice : 0;
  const revision = cyclesTotal ? cyclesValides / cyclesTotal : 0;
  return Math.min(1, tenue * 0.8 + revision * 0.2);
}
