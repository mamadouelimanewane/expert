// Clôture d'un cabinet : demande par son administrateur, clôture prononcée par un opérateur (accès coupé, données
// conservées), puis suppression définitive possible après un délai de conservation, sur confirmation explicite.
import { prismaSystem } from "@/lib/prisma";
import { TENANT_PRISMA_MODELS } from "@/lib/tenant-models";
import { supprimerPiece } from "@/lib/stockage-pieces";

/** Délai entre la clôture et la suppression définitive possible : le cabinet peut encore exporter ou revenir. */
export const DELAI_SUPPRESSION_JOURS = 30;

export function suppressionPossible(c: { statut: string; clotureLe: Date | null }, maintenant = new Date()) {
  if (c.statut !== "CANCELLED" || !c.clotureLe) return { possible: false, raison: "Le cabinet doit d'abord être clôturé." };
  const jours = Math.floor((maintenant.getTime() - c.clotureLe.getTime()) / 86_400_000);
  if (jours < DELAI_SUPPRESSION_JOURS) return { possible: false, raison: `Suppression possible ${DELAI_SUPPRESSION_JOURS} jours après la clôture (encore ${DELAI_SUPPRESSION_JOURS - jours} jour(s)).` };
  return { possible: true, raison: "" };
}

type Delegue = { deleteMany: (a: unknown) => Promise<{ count: number }>; findMany: (a: unknown) => Promise<{ storageKey?: string | null }[]> };

/** Suppression définitive de toutes les données d'un cabinet (tables cloisonnées, fichiers stockés, comptes, cabinet). */
export async function supprimerCabinet(cabinetId: string) {
  const client = prismaSystem as unknown as Record<string, Delegue>;
  // Fichiers stockés (pièces, documents RH) : effacés avant les enregistrements qui les référencent.
  for (const [modele, where] of [["document", { cabinetId, storageKey: { not: null } }], ["documentRH", { cabinetId }]] as const) {
    const d = client[modele];
    if (!d) continue;
    const lignes = await d.findMany({ where, select: { storageKey: true } });
    for (const l of lignes) if (l.storageKey) await supprimerPiece(l.storageKey).catch(() => undefined);
  }
  const bilan: Record<string, number> = {};
  for (const m of TENANT_PRISMA_MODELS) {
    // Conservés : comptes (supprimés à part), journal d'audit et paiements d'abonnement (preuves et reçus de la plateforme).
    if (["User", "AuditLog", "PaiementAbonnement"].includes(m.name)) continue;
    const d = client[m.delegate];
    if (!d?.deleteMany) continue;
    const r = await d.deleteMany({ where: { cabinetId } });
    if (r.count) bilan[m.name] = r.count;
  }
  bilan.User = (await prismaSystem.user.deleteMany({ where: { cabinetId } })).count;
  await prismaSystem.paiementAbonnement.updateMany({ where: { cabinetId }, data: { lien: null } });
  try { await prismaSystem.cabinet.delete({ where: { id: cabinetId } }); }
  catch {
    // Une référence résiduelle empêche la suppression : la fiche est vidée de ses informations d'identification.
    await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { nom: "Cabinet supprimé", raisonSociale: null, email: null, phone: null, adresse: null, ville: null, ninea: null, rccm: null, numeroOrdre: null, statut: "CANCELLED" } });
  }
  return bilan;
}
