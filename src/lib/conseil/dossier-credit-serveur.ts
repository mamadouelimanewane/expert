// Calcul complet d'un dossier de crédit côté serveur : lecture de la trésorerie selon la source choisie, puis calculs purs.
import prisma from "@/lib/prisma";
import { activiteMensuelle, capaciteRemboursement, mouvementsDepuisEcritures, piecesRequises, pointsAttention, statistiquesActivite, tableauRemboursement, type Garantie, type Mois, type Mouvement, type TypeEntreprise } from "./dossier-credit";
import { fondsPourPays, RELEVE_LE } from "./fonds-garantie";
import type { DossierCredit } from "@prisma/client";

/** Fin de la période : fin du dernier mois complet (ou date choisie). */
export function finDePeriode(d: Date | null | undefined) {
  if (d) return d;
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
}

export async function mouvementsDuClient(clientId: string, cabinetId: string | null | undefined, source: string, fin: Date): Promise<Mouvement[]> {
  const debut = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() - 11, 1));
  const borne = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() + 1, 1));
  if (source === "COMPTA") {
    const tresoIds = await prisma.ligneEcriture.findMany({ where: { clientId, cabinetId, validee: true, date: { gte: debut, lt: borne }, compte: { startsWith: "5" } }, select: { ecritureId: true }, take: 50000 });
    const ids = [...new Set(tresoIds.map((l) => l.ecritureId))];
    if (!ids.length) return [];
    const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, cabinetId, ecritureId: { in: ids } }, select: { ecritureId: true, date: true, compte: true, debit: true, credit: true }, take: 200000 });
    return mouvementsDepuisEcritures(lignes);
  }
  const [banque, mm] = await Promise.all([
    prisma.ligneReleveBancaire.findMany({ where: { clientId, cabinetId, date: { gte: debut, lt: borne } }, select: { date: true, libelle: true, montant: true, sens: true }, take: 50000 }),
    prisma.mobileMoneyTransaction.findMany({ where: { clientId, cabinetId, transactionDate: { gte: debut, lt: borne } }, select: { transactionDate: true, senderName: true, amount: true, type: true }, take: 50000 }),
  ]);
  return [
    ...banque.map((l) => ({ date: l.date.toISOString().slice(0, 10), montant: Math.abs(l.montant), sens: (l.sens === "OUT" ? "OUT" : "IN") as "IN" | "OUT", libelle: l.libelle, source: "BANQUE" as const })),
    ...mm.map((t) => ({ date: t.transactionDate.toISOString().slice(0, 10), montant: Math.abs(t.amount), sens: (t.type === "OUT" ? "OUT" : "IN") as "IN" | "OUT", libelle: t.senderName ?? "", source: "MOBILE_MONEY" as const })),
  ];
}

export async function calculerDossier(d: DossierCredit) {
  const fin = finDePeriode(d.finPeriode);
  let mois: Mois[];
  if (d.source === "FICHIER") {
    const imp = (d.activiteImportee ?? { mois: [] }) as { mois?: Mois[] };
    const base = activiteMensuelle([], fin);
    const parMois = new Map((imp.mois ?? []).map((m) => [m.mois, m]));
    mois = base.map((m) => { const x = parMois.get(m.mois); return x ? { ...m, encaissements: Math.round(x.encaissements), decaissements: Math.round(x.decaissements), echeances: Math.round(x.echeances), exclus: Math.round(x.exclus), excedent: Math.round(x.encaissements - x.decaissements) } : m; });
  } else if (d.clientId) {
    mois = activiteMensuelle(await mouvementsDuClient(d.clientId, d.cabinetId, d.source, fin), fin);
  } else mois = activiteMensuelle([], fin);
  const stats = statistiquesActivite(mois);
  const demande = { montant: d.montant, dureeMois: d.dureeMois, tauxAnnuel: d.tauxAnnuel, differeMois: d.differeMois, couvertureCible: d.couvertureCible, apport: d.apport, coutProjet: d.coutProjet };
  const capacite = capaciteRemboursement(stats, demande);
  const garanties = (d.garanties ?? []) as Garantie[];
  const avecEtats = d.typeEntreprise === "SOCIETE" || d.source === "COMPTA";
  return {
    fin: fin.toISOString().slice(0, 10), mois, stats, capacite,
    tableau: d.montant > 0 ? tableauRemboursement(d.montant, d.tauxAnnuel, d.dureeMois, d.differeMois) : null,
    points: pointsAttention(stats, capacite, demande, garanties),
    pieces: piecesRequises(d.typeEntreprise as TypeEntreprise, d.objet, avecEtats),
    fonds: fondsPourPays(d.pays), fondsReleveLe: RELEVE_LE,
  };
}
export type CalculDossier = Awaited<ReturnType<typeof calculerDossier>>;
