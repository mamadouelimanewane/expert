// Écriture comptable d'une période de paie validée (dossier interne du cabinet). Fonction pure.
import type { ParametresRH } from "./parametres";

export type BulletinCompta = { grossSalary: number; netSalary: number; taxes: number; employeeSocials: number; employerSocials: number; avantagesNature?: number };

export function lignesEcriturePaie(bulletins: BulletinCompta[], comptes: ParametresRH["comptesPaie"], periode: string) {
  const r = (n: number) => Math.round(n);
  const brut = r(bulletins.reduce((s, b) => s + b.grossSalary, 0));
  const patronal = r(bulletins.reduce((s, b) => s + b.employerSocials, 0));
  const salarial = r(bulletins.reduce((s, b) => s + b.employeeSocials, 0));
  const impots = r(bulletins.reduce((s, b) => s + b.taxes, 0));
  const netBulletins = r(bulletins.reduce((s, b) => s + b.netSalary, 0));
  // Net à payer = solde, pour que l'écriture soit équilibrée ; écart signalé s'il diffère du total des nets des bulletins.
  const net = brut - salarial - impots;
  const avertissements: string[] = [];
  if (Math.abs(net - netBulletins) > bulletins.length) avertissements.push(`Le net calculé (${net.toLocaleString("fr-FR")}) diffère du total des nets des bulletins (${netBulletins.toLocaleString("fr-FR")}) : avantages en nature ou retenues hors cotisations à vérifier avant validation.`);
  const lignes = [
    { compte: comptes.salaires, libelle: `Salaires bruts ${periode}`, debit: brut, credit: 0 },
    { compte: comptes.chargesSociales, libelle: `Charges sociales patronales ${periode}`, debit: patronal, credit: 0 },
    { compte: comptes.organismesSociaux, libelle: `Cotisations sociales ${periode}`, debit: 0, credit: salarial + patronal },
    { compte: comptes.impots, libelle: `Impôts sur salaires retenus ${periode}`, debit: 0, credit: impots },
    { compte: comptes.netAPayer, libelle: `Rémunérations dues ${periode}`, debit: 0, credit: net },
  ].filter((l) => l.debit || l.credit);
  return { lignes, totaux: { brut, patronal, salarial, impots, net }, avertissements };
}
