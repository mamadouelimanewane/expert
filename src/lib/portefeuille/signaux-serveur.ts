import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { moisAvant, signauxDossier, trierSignaux, type LigneSignal, type Signal } from "./signaux";

const nomClient = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Dossier";

/** Signaux de tous les dossiers actifs du cabinet. */
export async function signauxPortefeuille(cabinetId: string, maintenant = new Date()): Promise<Signal[]> {
  return (await signauxPortefeuilleDetail(cabinetId, maintenant)).signaux;
}

/** Signaux et nombre de dossiers qui avaient des écritures sur la période analysée. */
export async function signauxPortefeuilleDetail(cabinetId: string, maintenant = new Date()): Promise<{ signaux: Signal[]; dossiersAnalyses: number }> {
  const courant = `${maintenant.getUTCFullYear()}-${String(maintenant.getUTCMonth() + 1).padStart(2, "0")}`;
  const ref = moisAvant(courant, 1);
  const debut = moisAvant(ref, 6);
  const [clients, ecritures, demandes] = await Promise.all([
    prismaSystem.client.findMany({ where: { cabinetId, isActive: true }, select: { id: true, companyName: true, firstName: true, lastName: true }, take: 1000 }),
    prismaSystem.tpeJournal.findMany({
      where: { cabinetId, status: { not: "REJECTED" }, createdAt: { gte: new Date(maintenant.getTime() - 400 * 86_400_000) } },
      select: { clientId: true, date: true, montant: true, debitCompte: true, creditCompte: true },
      take: 80_000,
    }),
    prismaSystem.clientRequest.findMany({ where: { cabinetId, statut: { in: ["ENVOYEE", "A_REVOIR"] } }, select: { clientId: true, createdAt: true, derniereRelanceAt: true }, take: 5000 }),
  ]);
  const parClient = new Map<string, LigneSignal[]>();
  for (const e of ecritures) {
    const d = normaliserDateISO(e.date);
    if (!d || d.slice(0, 7) < debut || d.slice(0, 7) > ref) continue;
    const l = parClient.get(e.clientId) ?? [];
    l.push({ date: d, montant: e.montant, debitCompte: e.debitCompte ?? "", creditCompte: e.creditCompte ?? "" });
    parClient.set(e.clientId, l);
  }
  const attente = new Map<string, { depuisJours: number }[]>();
  for (const d of demandes) {
    const l = attente.get(d.clientId) ?? [];
    l.push({ depuisJours: Math.floor((maintenant.getTime() - d.createdAt.getTime()) / 86_400_000) });
    attente.set(d.clientId, l);
  }
  const tous: Signal[] = [];
  for (const c of clients) {
    tous.push(...signauxDossier({ clientId: c.id, client: nomClient(c), lignes: parClient.get(c.id) ?? [], moisReference: ref, demandesEnAttente: attente.get(c.id) ?? [] }));
  }
  return { signaux: trierSignaux(tous), dossiersAnalyses: parClient.size };
}
