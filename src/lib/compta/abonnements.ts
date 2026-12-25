/** Mois (AAAA-MM) à générer pour un abonnement : depuis le début (ou après le dernier généré) jusqu'au mois courant, avant la fin. */
export function moisAGenerer(a: { debut: Date; fin: Date | null; dernierMois: string | null; jour: number }, maintenant: Date): string[] {
  const res: string[] = [];
  const courant = maintenant.toISOString().slice(0, 7);
  let d = new Date(Date.UTC(a.debut.getUTCFullYear(), a.debut.getUTCMonth(), 1));
  while (d.toISOString().slice(0, 7) <= courant && res.length < 24) {
    const m = d.toISOString().slice(0, 7);
    const jourEcriture = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), Math.min(a.jour, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())));
    const avantFin = !a.fin || jourEcriture <= a.fin;
    const echu = jourEcriture <= maintenant;
    if ((!a.dernierMois || m > a.dernierMois) && avantFin && echu && jourEcriture >= a.debut) res.push(m);
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  }
  return res;
}
