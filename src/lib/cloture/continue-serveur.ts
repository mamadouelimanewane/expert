import { prismaSystem } from "@/lib/prisma";
import { lancerAgentCloture, type ResultatAgentCloture } from "@/lib/agents/cloture-serveur";
import { etatDepuisResultat, moisCourant, type EtatDossier } from "./continue";

/** Dernier passage de la clôture en continu pour chaque dossier du cabinet, sur le mois. */
export async function etatsClotureContinue(cabinetId: string, periode = moisCourant()): Promise<EtatDossier[]> {
  const runs = await prismaSystem.agentRun.findMany({
    where: { cabinetId, type: "CLOTURE_CONTINUE", periode },
    orderBy: { createdAt: "desc" },
    select: { clientId: true, resultat: true, createdAt: true },
    take: 3000,
  });
  const vus = new Set<string>();
  const etats: EtatDossier[] = [];
  for (const r of runs) {
    if (!r.clientId || vus.has(r.clientId)) continue;
    vus.add(r.clientId);
    etats.push(etatDepuisResultat(r.clientId, r.resultat as unknown as ResultatAgentCloture, r.createdAt));
  }
  return etats.sort((a, b) => a.avancement - b.avancement);
}

/**
 * Repasse sur les dossiers d'un cabinet (ou de tous) qui ont reçu des écritures
 * depuis `depuis`, dans la limite de temps donnée. Sans IA : aucun crédit consommé.
 */
export async function rafraichirClotureContinue(p: { cabinetId?: string; depuis?: Date; tempsMaxMs?: number; userId?: string | null }) {
  const periode = moisCourant();
  const debut = Date.now();
  const where = { ...(p.cabinetId ? { cabinetId: p.cabinetId } : { cabinetId: { not: null } }), ...(p.depuis ? { createdAt: { gte: p.depuis } } : {}) };
  const paires = await prismaSystem.tpeJournal.findMany({ where, select: { cabinetId: true, clientId: true }, distinct: ["cabinetId", "clientId"], take: 2000 });
  let traites = 0;
  for (const x of paires) {
    if (Date.now() - debut > (p.tempsMaxMs ?? 120_000)) break;
    if (!x.cabinetId) continue;
    const r = await lancerAgentCloture({ cabinetId: x.cabinetId, clientId: x.clientId, periode, userId: p.userId ?? null, type: "CLOTURE_CONTINUE" }).catch(() => null);
    if (r) traites++;
  }
  // On ne garde que les 3 derniers passages par dossier et par mois.
  const anciens = await prismaSystem.agentRun.findMany({ where: { type: "CLOTURE_CONTINUE", periode, ...(p.cabinetId ? { cabinetId: p.cabinetId } : {}) }, orderBy: { createdAt: "desc" }, select: { id: true, clientId: true }, take: 10_000 });
  const compte = new Map<string, number>();
  const aSupprimer: string[] = [];
  for (const a of anciens) { const k = a.clientId ?? ""; const n = (compte.get(k) ?? 0) + 1; compte.set(k, n); if (n > 3) aSupprimer.push(a.id); }
  if (aSupprimer.length) await prismaSystem.agentRun.deleteMany({ where: { id: { in: aSupprimer } } });
  return { periode, traites, total: paires.length };
}
