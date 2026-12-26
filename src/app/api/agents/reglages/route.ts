import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireAdmin, requireStaff } from "@/lib/api-auth";
import { peutConfigurerAgents } from "@/lib/agents/regles-agents";

// Réglage des droits des agents : qui peut les lancer. La configuration reste réservée aux administrateurs et experts.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const c = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { agentsLancement: true } });
  return NextResponse.json({ agentsLancement: c?.agentsLancement ?? "TOUS", peutConfigurer: peutConfigurerAgents(session.role), role: session.role });
}

export async function PUT(req: Request) {
  const { session, denied } = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => ({})) as { agentsLancement?: string };
  if (!session.cabinetId || !["TOUS", "EXPERTS"].includes(b.agentsLancement ?? "")) return NextResponse.json({ error: "Réglage invalide." }, { status: 400 });
  await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { agentsLancement: b.agentsLancement } });
  return NextResponse.json({ ok: true });
}
