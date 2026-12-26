import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { controleAgents } from "@/lib/agents/droits-serveur";
import { analyserPortefeuille, analyserUnDossier } from "@/lib/agents/equipe-serveur";

export const maxDuration = 120;

// GET ?run=<id> → un rapport ; GET → les derniers rapports de l'analyste.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const run = new URL(req.url).searchParams.get("run");
  if (run) {
    if (!isObjectId(run)) return NextResponse.json({ error: "Rapport invalide." }, { status: 400 });
    const r = await prismaSystem.agentRun.findFirst({ where: { id: run, cabinetId: session.cabinetId, type: { in: ["ANALYSTE", "ANALYSTE_PORTEFEUILLE"] } } });
    return r ? NextResponse.json(r) : NextResponse.json({ error: "Rapport introuvable." }, { status: 404 });
  }
  const runs = await prismaSystem.agentRun.findMany({ where: { cabinetId: session.cabinetId, type: { in: ["ANALYSTE", "ANALYSTE_PORTEFEUILLE"] } }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, type: true, clientId: true, periode: true, statut: true, createdAt: true, resultat: true } });
  return NextResponse.json({ runs: runs.map((r) => ({ ...r, resultat: undefined, client: (r.resultat as { client?: string })?.client ?? "", constats: ((r.resultat as { constats?: unknown[] })?.constats ?? []).length })) });
}

// POST { clientId, redaction? } → analyse d'un dossier ; POST { portefeuille: true } → tous les dossiers actifs (sans IA).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "lancer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { clientId?: string; portefeuille?: boolean; redaction?: boolean };
  if (b.portefeuille) return NextResponse.json(await analyserPortefeuille({ cabinetId: session.cabinetId!, userId: session.id }));
  if (!isObjectId(b.clientId)) return NextResponse.json({ error: "Choisissez un dossier." }, { status: 400 });
  const r = await analyserUnDossier({ cabinetId: session.cabinetId!, clientId: b.clientId!, userId: session.id, redaction: b.redaction !== false });
  return r ? NextResponse.json(r) : NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
}
