import prisma from "@/lib/prisma";
import { analyserCreances, calculerCession, COMPTES_PROPOSES, ecrituresCession, rappelsContrat, type ComptesAffacturage, type ConditionsContrat, type CriteresCessibilite } from "@/lib/financement/affacturage";

export type Cession = { id: string; date: string; debiteur: string; piece: string; montant: number; echeance: string; statut: "REMISE" | "REGLEE" | "IMPAYEE" };

/** Créances clients non lettrées du dossier, analysées selon les critères du cabinet. */
export async function creancesDuDossier(clientId: string, criteres?: CriteresCessibilite) {
  const [tiers, lignes] = await Promise.all([
    prisma.tiersComptable.findMany({ where: { clientId, type: "CLIENT" }, select: { id: true, nom: true, ninea: true, societeLieeId: true, delaiPaiementJours: true }, take: 5000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, validee: true, lettrage: null, tiersId: { not: null }, compte: { startsWith: "41" } }, select: { ecritureId: true, tiersId: true, debit: true, credit: true, date: true, echeance: true }, take: 100000 }),
  ]);
  // Le numéro de facture est porté par l'écriture, pas par la ligne.
  const ids = [...new Set(lignes.map((l) => l.ecritureId))];
  const pieces = new Map<string, string | null>();
  for (let i = 0; i < ids.length; i += 5000) {
    const e = await prisma.ecritureComptable.findMany({ where: { clientId, id: { in: ids.slice(i, i + 5000) } }, select: { id: true, piece: true } });
    for (const x of e) pieces.set(x.id, x.piece);
  }
  return analyserCreances(lignes.map((l) => ({ piece: pieces.get(l.ecritureId) ?? null, tiersId: l.tiersId, debit: l.debit, credit: l.credit, date: l.date, echeance: l.echeance })), tiers, new Date(), criteres);
}

/** Contrat enrichi : montants de chaque cession, écritures proposées, rappels. */
export function detaillerContrat(c: { recours: string; tauxAvance: number; commissionPct: number; tauxFinancement: number; retenuePct: number; inscriptionRccm: string; plafond: number; cessions: unknown; comptes: unknown }, tauxTvaCommission: number) {
  const k: ConditionsContrat = { recours: c.recours === "SANS_RECOURS" ? "SANS_RECOURS" : "AVEC_RECOURS", tauxAvance: c.tauxAvance, commissionPct: c.commissionPct, tauxFinancement: c.tauxFinancement, retenuePct: c.retenuePct };
  const comptes: ComptesAffacturage = { ...COMPTES_PROPOSES, ...((c.comptes as Partial<ComptesAffacturage> | null) ?? {}) };
  const cessions = (Array.isArray(c.cessions) ? (c.cessions as Cession[]) : []).map((s) => {
    const jours = Math.max(0, Math.round((new Date(s.echeance).getTime() - new Date(s.date).getTime()) / 86_400_000));
    const calcul = calculerCession(s.montant, jours, k);
    return { ...s, jours, calcul, ecritures: ecrituresCession(calcul, k, s.piece, comptes, tauxTvaCommission) };
  });
  const encours = cessions.filter((s) => s.statut === "REMISE").reduce((t, s) => t + s.montant, 0);
  return { cessions, comptes, encoursCede: encours, rappels: rappelsContrat(c, encours) };
}
