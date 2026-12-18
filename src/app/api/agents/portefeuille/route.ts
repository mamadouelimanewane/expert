import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { santePortefeuille } from "@/lib/agents/serveur-agents";
import { lancerAgentCloture } from "@/lib/agents/cloture-serveur";

export const maxDuration = 300;

// GET : santé de tous les dossiers du cabinet.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  return NextResponse.json(await santePortefeuille(session.cabinetId));
}

// POST { periode: "AAAA-MM" } : l'agent de clôture passe sur tous les dossiers qui ont des écritures.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const b = await req.json().catch(() => null) as { periode?: string } | null;
  const periode = b?.periode ?? "";
  if (!session.cabinetId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return NextResponse.json({ error: "periode (AAAA-MM) requise." }, { status: 400 });
  const avecEcritures = await prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId }, select: { clientId: true }, distinct: ["clientId"], take: 500 });
  const debut = Date.now();
  let traites = 0;
  for (const { clientId } of avecEcritures) {
    if (Date.now() - debut > 240_000) break;
    if (await lancerAgentCloture({ cabinetId: session.cabinetId, clientId, periode, userId: session.id })) traites++;
  }
  return NextResponse.json({ traites, total: avecEcritures.length });
}
