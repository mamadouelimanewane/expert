// Écriture comptable d'une période de paie validée (dossier interne du cabinet). Fonction pure.
import type { ParametresRH } from "./parametres";

export type BulletinCompta = { grossSalary: number; netSalary: number; taxes: number; employeeSocials: number; employerSocials: number; avantagesNature?: number; retenues?: unknown };
type Retenue = { type?: string; source?: string; montant: number };

export function lignesEcriturePaie(bulletins: BulletinCompta[], comptes: ParametresRH["comptesPaie"], periode: string) {
  const r = (n: number) => Math.round(n);
  const brut = r(bulletins.reduce((s, b) => s + b.grossSalary, 0));
  const patronal = r(bulletins.reduce((s, b) => s + b.employerSocials, 0));
  const salarial = r(bulletins.reduce((s, b) => s + b.employeeSocials, 0));
  const impots = r(bulletins.reduce((s, b) => s + b.taxes, 0));
  const netBulletins = r(bulletins.reduce((s, b) => s + b.netSalary, 0));
  // Net à payer = solde, pour que l'écriture soit équilibrée ; écart signalé s'il diffère du total des nets des bulletins.
  const retenues = bulletins.flatMap((b) => (Array.isArray(b.retenues) ? (b.retenues as Retenue[]) : []));
  const avances = r(retenues.filter((x) => x.source === "AVANCE").reduce((t, x) => t + x.montant, 0));
  const oppositions = r(retenues.filter((x) => x.source !== "AVANCE").reduce((t, x) => t + x.montant, 0));
  const net = brut - salarial - impots - avances - oppositions;
  const avertissements: string[] = [];
  if (Math.abs(net + avances + oppositions - netBulletins) > bulletins.length) avertissements.push(`Le net calculé (${net.toLocaleString("fr-FR")}) diffère du total des nets des bulletins (${netBulletins.toLocaleString("fr-FR")}) : avantages en nature ou retenues hors cotisations à vérifier avant validation.`);
  const lignes = [
    { compte: comptes.salaires, libelle: `Salaires bruts ${periode}`, debit: brut, credit: 0 },
    { compte: comptes.chargesSociales, libelle: `Charges sociales patronales ${periode}`, debit: patronal, credit: 0 },
    { compte: comptes.organismesSociaux, libelle: `Cotisations sociales ${periode}`, debit: 0, credit: salarial + patronal },
    { compte: comptes.impots, libelle: `Impôts sur salaires retenus ${periode}`, debit: 0, credit: impots },
    { compte: comptes.avances, libelle: `Remboursement d'avances et acomptes ${periode}`, debit: 0, credit: avances },
    { compte: comptes.oppositions, libelle: `Saisies, cessions et retenues diverses ${periode}`, debit: 0, credit: oppositions },
    { compte: comptes.netAPayer, libelle: `Rémunérations dues ${periode}`, debit: 0, credit: net },
  ].filter((l) => l.debit || l.credit);
  if (oppositions) avertissements.push("Les retenues diverses sont créditées au compte des oppositions : ventilez si une partie relève d'un autre compte (cotisation volontaire, prêt…).");
  return { lignes, totaux: { brut, patronal, salarial, impots, avances, oppositions, net }, avertissements };
}
