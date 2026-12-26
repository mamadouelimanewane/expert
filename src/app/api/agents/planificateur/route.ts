import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { controleAgents } from "@/lib/agents/droits-serveur";
import { planifierTresorerie, retenirScenario } from "@/lib/agents/equipe-serveur";

export const maxDuration = 90;

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const run = new URL(req.url).searchParams.get("run");
  if (run) {
    if (!isObjectId(run)) return NextResponse.json({ error: "Rapport invalide." }, { status: 400 });
    const r = await prismaSystem.agentRun.findFirst({ where: { id: run, cabinetId: session.cabinetId, type: "PLANIFICATEUR" } });
    return r ? NextResponse.json(r) : NextResponse.json({ error: "Rapport introuvable." }, { status: 404 });
  }
  const runs = await prismaSystem.agentRun.findMany({ where: { cabinetId: session.cabinetId, type: "PLANIFICATEUR" }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, periode: true, createdAt: true, resultat: true } });
  return NextResponse.json({ runs: runs.map((r) => ({ id: r.id, periode: r.periode, createdAt: r.createdAt, client: (r.resultat as { client?: string })?.client ?? "", decision: (r.resultat as { decision?: unknown })?.decision ?? null })) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "lancer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { clientId?: string; redaction?: boolean };
  if (!isObjectId(b.clientId)) return NextResponse.json({ error: "Choisissez un dossier." }, { status: 400 });
  const r = await planifierTresorerie({ cabinetId: session.cabinetId!, clientId: b.clientId!, userId: session.id, redaction: b.redaction !== false });
  return r ? NextResponse.json(r) : NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
}

// PATCH { runId, scenario } → le collaborateur retient un scénario (décision tracée).
export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "lancer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { runId?: string; scenario?: string };
  if (!isObjectId(b.runId) || !["prudent", "central", "volontaire"].includes(b.scenario ?? "")) return NextResponse.json({ error: "Scénario invalide." }, { status: 400 });
  const r = await retenirScenario({ cabinetId: session.cabinetId!, runId: b.runId!, scenario: b.scenario!, userId: session.id });
  return r ? NextResponse.json(r) : NextResponse.json({ error: "Rapport introuvable." }, { status: 404 });
}
