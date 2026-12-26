// Coût horaire réel d'un collaborateur à partir de ses bulletins de paie : (brut + charges patronales) annualisés / heures disponibles.

export type BulletinCout = { grossSalary: number; employerSocials: number; periodName?: string };

export function coutHoraire(bulletins: BulletinCout[], heuresAnnuelles: number) {
  if (!bulletins.length || heuresAnnuelles <= 0) return null;
  const total = bulletins.reduce((s, b) => s + b.grossSalary + b.employerSocials, 0);
  const annuel = (total / bulletins.length) * 12;
  return { coutAnnuel: Math.round(annuel), coutHoraire: Math.round(annuel / heuresAnnuelles), mois: bulletins.length };
}
