import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { controleAgents } from "@/lib/agents/droits-serveur";
import { executerMission } from "@/lib/agents/equipe-serveur";
import { prochainLancement } from "@/lib/agents/regles-agents";

export const maxDuration = 120;

const Schema = z.object({
  nom: z.string().trim().min(2).max(120),
  agent: z.string().regex(/^(ANALYSTE|PLANIFICATEUR|PERSO:[a-f0-9]{24})$/i),
  portee: z.enum(["DOSSIER", "PORTEFEUILLE", "CABINET"]),
  clientId: z.string().regex(/^[a-f0-9]{24}$/i).nullable().optional(),
  frequence: z.enum(["HEBDOMADAIRE", "MENSUELLE"]),
  redaction: z.boolean().default(true),
  destinataires: z.array(z.string().regex(/^[a-f0-9]{24}$/i)).max(30).default([]),
});

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const [missions, utilisateurs, agents] = await Promise.all([
    prismaSystem.missionAgent.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" }, take: 100 }),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true, role: { not: "CLIENT" } }, select: { id: true, firstName: true, lastName: true, email: true }, take: 200 }),
    prismaSystem.agentPersonnalise.findMany({ where: { cabinetId: session.cabinetId, actif: true }, select: { id: true, nom: true, portee: true }, take: 100 }),
  ]);
  return NextResponse.json({ missions, utilisateurs, agentsPersonnalises: agents, moi: session.id });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const b = await req.json().catch(() => ({})) as Record<string, unknown>;
  // Lancer maintenant une mission existante : droit de lancer suffit.
  if (b.lancer && isObjectId(b.id)) {
    const refus = await controleAgents(session, "lancer");
    if (refus) return refus;
    const m = await prismaSystem.missionAgent.findFirst({ where: { id: String(b.id), cabinetId: session.cabinetId! } });
    if (!m) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
    return NextResponse.json(await executerMission(m));
  }
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const p = Schema.safeParse(b);
  if (!p.success) return NextResponse.json({ error: "Mission incomplète : nom, agent, portée et fréquence sont requis." }, { status: 400 });
  const d = p.data;
  if ((d.portee === "DOSSIER" || d.agent === "PLANIFICATEUR") && !d.clientId) return NextResponse.json({ error: "Choisissez le dossier de la mission." }, { status: 400 });
  if (d.clientId && !(await prismaSystem.client.findFirst({ where: { id: d.clientId, cabinetId: session.cabinetId! }, select: { id: true } }))) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const m = await prismaSystem.missionAgent.create({ data: { cabinetId: session.cabinetId!, nom: d.nom, agent: d.agent.toUpperCase().startsWith("PERSO:") ? `PERSO:${d.agent.slice(6).toLowerCase()}` : d.agent.toUpperCase(), portee: d.portee, clientId: d.clientId ?? null, frequence: d.frequence, redaction: d.redaction, destinataires: d.destinataires.length ? d.destinataires : [session.id], prochainLancementAt: prochainLancement(d.frequence, new Date()), creeParId: session.id } });
  return NextResponse.json(m, { status: 201 });
}

// PATCH { id, actif } → suspendre ou reprendre.
export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { id?: string; actif?: boolean };
  if (!isObjectId(b.id) || typeof b.actif !== "boolean") return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const r = await prismaSystem.missionAgent.updateMany({ where: { id: b.id, cabinetId: session.cabinetId! }, data: { actif: b.actif } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const id = new URL(req.url).searchParams.get("id");
  if (!isObjectId(id)) return NextResponse.json({ error: "Mission invalide." }, { status: 400 });
  const r = await prismaSystem.missionAgent.deleteMany({ where: { id: id!, cabinetId: session.cabinetId! } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
}
