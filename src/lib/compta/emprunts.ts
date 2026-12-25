// Emprunts et contrats de location-acquisition : tableau de remboursement à échéances constantes,
// écritures d'échéance et intérêts courus non échus à la clôture.
import type { Ligne } from "./journal";

const r2 = (n: number) => Math.round(n * 100) / 100;
export type Echeance = { numero: number; date: Date; capitalDebut: number; interets: number; capital: number; assurance: number; total: number; capitalFin: number };

export function tableauRemboursement(e: { capital: number; tauxAnnuel: number; nombreEcheances: number; periodicite: number; premiereEcheance: Date; assurance?: number }): Echeance[] {
  const t = e.tauxAnnuel / 100 / e.periodicite, n = e.nombreEcheances;
  const versement = t ? (e.capital * t) / (1 - Math.pow(1 + t, -n)) : e.capital / n;
  const res: Echeance[] = [];
  let crd = e.capital;
  for (let i = 1; i <= n; i++) {
    const interets = r2(crd * t);
    const capital = i === n ? r2(crd) : r2(versement - interets);
    const date = new Date(Date.UTC(e.premiereEcheance.getUTCFullYear(), e.premiereEcheance.getUTCMonth() + Math.round(((i - 1) * 12) / e.periodicite), e.premiereEcheance.getUTCDate()));
    res.push({ numero: i, date, capitalDebut: r2(crd), interets, capital, assurance: r2(e.assurance ?? 0), total: r2(interets + capital + (e.assurance ?? 0)), capitalFin: r2(crd - capital) });
    crd = r2(crd - capital);
  }
  return res;
}

export function lignesEcheance(e: { libelle: string; compteDette: string; compteInterets: string; compteTresorerie: string }, ech: Echeance, compteAssurance: string): Ligne[] {
  const lib = `${e.libelle} — échéance ${ech.numero}`;
  return [
    { compte: e.compteDette, libelle: lib, debit: ech.capital, credit: 0 },
    ...(ech.interets ? [{ compte: e.compteInterets, libelle: `Intérêts ${lib}`, debit: ech.interets, credit: 0 }] : []),
    ...(ech.assurance ? [{ compte: compteAssurance, libelle: `Assurance ${lib}`, debit: ech.assurance, credit: 0 }] : []),
    { compte: e.compteTresorerie, libelle: lib, debit: 0, credit: ech.total },
  ];
}

/** Intérêts courus entre la dernière échéance payée (ou le début) et la clôture, au prorata des jours. */
export function interetsCourus(tableau: Echeance[], cloture: Date, periodicite: number): number {
  const suivante = tableau.find((x) => x.date > cloture);
  if (!suivante) return 0;
  const precedente = [...tableau].reverse().find((x) => x.date <= cloture);
  const debutPeriode = precedente ? precedente.date : new Date(Date.UTC(suivante.date.getUTCFullYear(), suivante.date.getUTCMonth() - Math.round(12 / periodicite), suivante.date.getUTCDate()));
  const jours = (cloture.getTime() - debutPeriode.getTime()) / 86_400_000;
  const total = (suivante.date.getTime() - debutPeriode.getTime()) / 86_400_000;
  return total > 0 ? r2((suivante.interets * Math.max(0, jours)) / total) : 0;
}

/** Capital restant dû à une date (dernière échéance passée). */
export const capitalRestantDu = (tableau: Echeance[], date: Date, capital: number) => [...tableau].reverse().find((x) => x.date <= date)?.capitalFin ?? capital;
