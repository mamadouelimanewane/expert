import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { prismaSystem } from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { CreditsIAEpuises } from "@/lib/ia/compteur";
import { lancerAgentPersonnalise } from "@/lib/agents/serveur-agents";

export const maxDuration = 300;
type Params = { params: Promise<{ id: string }> };

// POST { clientId? } : lance l'agent. PATCH { actif?, consignes?, nom? } : modifie. DELETE : supprime.
export async function POST(req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const b = await req.json().catch(() => null) as { clientId?: string } | null;
  try {
    const r = await lancerAgentPersonnalise({ cabinetId: session.cabinetId, agentId: id, clientId: b?.clientId && isObjectId(b.clientId) ? b.clientId : null, userId: session.id });
    if (!r) return NextResponse.json({ error: "Agent introuvable." }, { status: 404 });
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof CreditsIAEpuises) return NextResponse.json({ error: e.message }, { status: 402 });
    return NextResponse.json({ error: e instanceof Error ? e.message : "Échec de l'agent." }, { status: 400 });
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const b = await req.json().catch(() => null) as { actif?: boolean; consignes?: string; nom?: string } | null;
  const data: { actif?: boolean; consignes?: string; nom?: string } = {};
  if (typeof b?.actif === "boolean") data.actif = b.actif;
  if (typeof b?.consignes === "string" && b.consignes.trim().length >= 20) data.consignes = b.consignes.trim().slice(0, 6000);
  if (typeof b?.nom === "string" && b.nom.trim()) data.nom = b.nom.trim().slice(0, 80);
  const r = await prismaSystem.agentPersonnalise.updateMany({ where: { id, cabinetId: session.cabinetId }, data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Introuvable." }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!session.cabinetId || !isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prismaSystem.agentPersonnalise.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Introuvable." }, { status: 404 });
}
