import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { joursOuvresDans, tableauCharge } from "@/lib/secretariat/charge";
import { membresCabinet } from "@/lib/secretariat/serveur";
import { nomsClients } from "@/lib/cac/serveur";

// GET ?semaines=4&heures=40 : charge de chaque collaborateur sur les missions à échéance dans la période.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const semaines = Math.min(12, Math.max(1, Number(u.searchParams.get("semaines")) || 4));
  const heuresHebdo = Math.min(60, Math.max(10, Number(u.searchParams.get("heures")) || 40));
  const maintenant = new Date();
  const fin = new Date(maintenant.getTime() + semaines * 7 * 86_400_000);
  const [membres, missions, conges] = await Promise.all([
    membresCabinet(session.cabinetId),
    prisma.mission.findMany({ where: { cabinetId: session.cabinetId, status: { in: ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] }, deadline: { not: null, lte: fin } }, select: { id: true, title: true, clientId: true, assignedToId: true, deadline: true, estimatedHours: true }, take: 2000 }),
    prisma.demandeConge.findMany({ where: { cabinetId: session.cabinetId, statut: "VALIDEE", debut: { lte: fin }, fin: { gte: maintenant } }, select: { userId: true, debut: true, fin: true }, take: 1000 }),
  ]);
  const temps = missions.length ? await prisma.timeEntry.groupBy({ by: ["missionId"], where: { cabinetId: session.cabinetId, missionId: { in: missions.map((m) => m.id) } }, _sum: { duration: true } }) : [];
  const passees = new Map(temps.map((t) => [t.missionId, t._sum.duration ?? 0]));
  const noms = await nomsClients(session.cabinetId, missions.map((m) => m.clientId));
  const r = tableauCharge({
    semaines, maintenant,
    membres: membres.filter((m) => m.role !== "ASSISTANT").map((m) => ({ id: m.id, nom: m.nom, heuresHebdo, joursConge: conges.filter((c) => c.userId === m.id).reduce((s, c) => s + joursOuvresDans(c.debut, c.fin, maintenant, fin), 0) })),
    missions: missions.map((m) => ({ id: m.id, titre: m.title, client: noms.get(m.clientId) ?? "Client", responsableId: m.assignedToId, echeance: m.deadline, heuresPrevues: m.estimatedHours ?? 0, heuresPassees: passees.get(m.id) ?? 0 })),
  });
  return NextResponse.json({ semaines, heuresHebdo, sansEstimation: missions.filter((m) => !m.estimatedHours).length, ...r });
}
