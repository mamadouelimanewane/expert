import { prismaSystem } from "@/lib/prisma";
import { creneauxLibres, OBJETS_PAR_DEFAUT, PLAGES_PAR_DEFAUT, type ObjetRdv, type Plage } from "@/lib/secretariat/rdv";

// Réglages de la prise de rendez-vous et créneaux libres d'un cabinet (requêtes à cabinet explicite).

export async function reglageRdv(cabinetId: string) {
  const r = await prismaSystem.reglageRendezVous.findFirst({ where: { cabinetId } });
  const plages = Array.isArray(r?.plages) && (r!.plages as unknown[]).length ? (r!.plages as Plage[]) : PLAGES_PAR_DEFAUT;
  const objets = Array.isArray(r?.objets) && (r!.objets as unknown[]).length ? (r!.objets as ObjetRdv[]) : OBJETS_PAR_DEFAUT;
  return { id: r?.id ?? null, actif: r?.actif ?? false, organisateurId: r?.organisateurId ?? null, dureeMinutes: r?.dureeMinutes ?? 45, delaiMinHeures: r?.delaiMinHeures ?? 24, horizonJours: r?.horizonJours ?? 21, plages, objets, lieu: r?.lieu ?? "" };
}

export async function creneauxDuCabinet(cabinetId: string, reglage: Awaited<ReturnType<typeof reglageRdv>>, maintenant = new Date()) {
  if (!reglage.organisateurId) return [];
  const fin = new Date(maintenant.getTime() + (reglage.horizonJours + 1) * 86_400_000);
  const [reunions, conges] = await Promise.all([
    prismaSystem.meeting.findMany({ where: { cabinetId, organizerId: reglage.organisateurId, status: "PLANIFIE", startTime: { lt: fin }, endTime: { gt: maintenant } }, select: { startTime: true, endTime: true }, take: 1000 }),
    prismaSystem.demandeConge.findMany({ where: { cabinetId, userId: reglage.organisateurId, statut: "VALIDEE", debut: { lt: fin }, fin: { gt: maintenant } }, select: { debut: true, fin: true }, take: 100 }),
  ]);
  const occupes = [
    ...reunions.map((m) => ({ debut: m.startTime, fin: m.endTime })),
    // Un congé bloque des journées entières, jusqu'à la fin du dernier jour.
    ...conges.map((c) => ({ debut: new Date(Date.UTC(c.debut.getUTCFullYear(), c.debut.getUTCMonth(), c.debut.getUTCDate())), fin: new Date(Date.UTC(c.fin.getUTCFullYear(), c.fin.getUTCMonth(), c.fin.getUTCDate()) + 86_400_000) })),
  ];
  return creneauxLibres({ plages: reglage.plages, dureeMinutes: reglage.dureeMinutes, delaiMinHeures: reglage.delaiMinHeures, horizonJours: reglage.horizonJours, occupes, maintenant, max: 80 });
}
