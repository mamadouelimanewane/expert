// Cumuls annuels d'un salarié (bulletin, état annuel des salaires). Fonction pure.

export type BulletinCumul = { mois: string | null; grossSalary: number; taxableIncome: number; taxes: number; employeeSocials: number; employerSocials: number; netSalary: number; netAPayer: number | null; bonuses?: number; absencesDays?: number; overtimeHours?: number };
export type Cumuls = { bulletins: number; brut: number; imposable: number; impots: number; cotisationsSalariales: number; chargesPatronales: number; net: number; netPaye: number };

export function cumulsAnnuels(bulletins: BulletinCumul[], jusquA: string): Cumuls {
  const annee = jusquA.slice(0, 4);
  const b = bulletins.filter((x) => x.mois && x.mois.startsWith(annee) && x.mois <= jusquA);
  const s = (f: (x: BulletinCumul) => number) => Math.round(b.reduce((t, x) => t + f(x), 0));
  return { bulletins: b.length, brut: s((x) => x.grossSalary), imposable: s((x) => x.taxableIncome), impots: s((x) => x.taxes), cotisationsSalariales: s((x) => x.employeeSocials), chargesPatronales: s((x) => x.employerSocials), net: s((x) => x.netSalary), netPaye: s((x) => x.netAPayer ?? x.netSalary) };
}
