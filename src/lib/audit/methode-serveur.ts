import prisma, { prismaSystem } from "@/lib/prisma";
import { soldesExercice } from "@/lib/cac/serveur";
import { agregats, bloquantsSignature, calculerSeuils, feuillesMaitresses, niveauDuRole, risqueCombine, suiviBudget, syntheseAnomalies, type Anomalie, type NiveauEquipe, type RisqueCycle, type Seuils, type Signature } from "@/lib/audit/methode";
import { nomClient } from "@/lib/financement/serveur";

export async function missionAudit(cabinetId: string, missionId: string) {
  return prisma.mission.findFirst({ where: { id: missionId, cabinetId, type: "AUDIT" }, select: { id: true, title: true, clientId: true, deadline: true, endDate: true, startDate: true, client: { select: { companyName: true, firstName: true, lastName: true } } } });
}

export async function etatRevue(cabinetId: string, missionId: string) {
  const [commentairesOuverts, sectionsNonRevues, echantillonsNonRevus, sections] = await Promise.all([
    prisma.auditReviewComment.count({ where: { cabinetId, missionId, status: "OPEN" } }),
    prisma.auditSection.count({ where: { cabinetId, missionId, reviewStatus: { not: "REVIEWED" } } }),
    prisma.auditSample.count({ where: { cabinetId, missionId, status: "DRAFT" } }),
    prisma.auditSection.count({ where: { cabinetId, missionId } }),
  ]);
  return { commentairesOuverts, sectionsNonRevues, echantillonsNonRevus, sections };
}

export async function reelParNiveau(cabinetId: string, missionId: string) {
  const t = await prisma.timeEntry.groupBy({ by: ["userId"], where: { cabinetId, missionId }, _sum: { duration: true } });
  const users = t.length ? await prismaSystem.user.findMany({ where: { cabinetId, id: { in: t.map((x) => x.userId) } }, select: { id: true, role: true } }) : [];
  const role = new Map(users.map((u) => [u.id, String(u.role)]));
  const r: Partial<Record<NiveauEquipe, number>> = {};
  for (const x of t) { const n = niveauDuRole(role.get(x.userId) ?? "COLLABORATOR"); r[n] = (r[n] ?? 0) + (x._sum.duration ?? 0); }
  return r;
}

/** Tout l'état de la méthode pour une mission. */
export async function etatMethode(cabinetId: string, missionId: string, exerciceDemande: number | null, session: { id: string; role: string }) {
  const mission = await missionAudit(cabinetId, missionId);
  if (!mission) return null;
  const planif = await prisma.auditPlanification.findFirst({ where: { cabinetId, missionId } });
  const exercice = exerciceDemande ?? planif?.exercice ?? (mission.endDate ?? mission.deadline ?? new Date()).getUTCFullYear() - 1;
  const [n, n1, revue, reel] = await Promise.all([soldesExercice(mission.clientId, exercice), soldesExercice(mission.clientId, exercice - 1), etatRevue(cabinetId, missionId), reelParNiveau(cabinetId, missionId)]);
  const seuilsSaisis = (planif?.seuils ?? null) as Seuils | null;
  const seuils = seuilsSaisis ? calculerSeuils(seuilsSaisis) : null;
  const risques = (Array.isArray(planif?.risques) ? planif!.risques : []) as RisqueCycle[];
  const anomalies = (Array.isArray(planif?.anomalies) ? planif!.anomalies : []) as Anomalie[];
  const signatures = (Array.isArray(planif?.signatures) ? planif!.signatures : []) as Signature[];
  const conclusion = (planif?.conclusion ?? null) as { texte?: string; opinion?: string } | null;
  const contexte = { seuilsFixes: Boolean(seuils && seuils.global > 0 && seuilsSaisis?.justification?.trim()), risquesEvalues: risques.length > 0, conclusion: Boolean(conclusion?.texte?.trim()), ...revue, signatures, userId: session.id, role: session.role };
  return {
    mission: { id: mission.id, titre: mission.title, client: mission.client ? nomClient(mission.client) : "Client", clientId: mission.clientId },
    exercice, balanceDisponible: n.length > 0, agregats: agregats(n),
    seuilsSaisis, seuils, risques: risques.map((r) => ({ ...r, niveau: risqueCombine(r) })), anomalies,
    synthese: seuils ? syntheseAnomalies(anomalies, seuils) : null,
    feuilles: feuillesMaitresses({ n, n1, anomalies, seuilPlanification: seuils?.planification ?? Number.POSITIVE_INFINITY }),
    budget: planif?.budget ?? {}, suiviBudget: suiviBudget((planif?.budget ?? {}) as never, reel),
    conclusion, signatures, verrouilleLe: planif?.verrouilleLe ?? null, revue,
    bloquants: { PREPARATION: bloquantsSignature({ ...contexte, niveau: "PREPARATION" }), REVUE: bloquantsSignature({ ...contexte, niveau: "REVUE" }), SIGNATURE: bloquantsSignature({ ...contexte, niveau: "SIGNATURE" }) },
  };
}
