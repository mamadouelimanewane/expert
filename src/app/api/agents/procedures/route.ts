import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { ACTIONS, prochainLancement, verifierProcedure } from "@/lib/procedures/procedures";
import { executerProcedure } from "@/lib/procedures/procedures-serveur";
import { peutConfigurerAgents } from "@/lib/agents/regles-agents";

export const maxDuration = 300;

// GET : procédures du cabinet et journal des 30 derniers passages.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [procedures, journal, equipe] = await Promise.all([
    prismaSystem.procedureCabinet.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { createdAt: "asc" } }),
    prismaSystem.agentRun.findMany({ where: { cabinetId: session.cabinetId, type: "PROCEDURE" }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, resultat: true, statut: true, createdAt: true, lanceParId: true } }),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true, role: { not: "CLIENT" } }, select: { id: true, firstName: true, lastName: true } }),
  ]);
  return NextResponse.json({ actions: ACTIONS, procedures, journal, equipe, peutConfigurer: peutConfigurerAgents(session.role) });
}

type Corps = { id?: string; nom?: string; action?: string; frequence?: string; jour?: number; destinataires?: string[]; actif?: boolean; lancer?: boolean };

// POST : créer une procédure, ou { id, lancer: true } pour la lancer maintenant.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const b = (await req.json().catch(() => null)) as Corps | null;
  if (!b) return NextResponse.json({ error: "Corps invalide." }, { status: 400 });

  if (b.lancer) {
    if (!isObjectId(b.id ?? "")) return NextResponse.json({ error: "Procédure invalide." }, { status: 400 });
    const p = await prismaSystem.procedureCabinet.findFirst({ where: { id: b.id, cabinetId: session.cabinetId } });
    if (!p) return NextResponse.json({ error: "Procédure introuvable." }, { status: 404 });
    const journal = await executerProcedure(p, new Date(), session.id);
    return NextResponse.json({ journal });
  }

  if (!peutConfigurerAgents(session.role)) return NextResponse.json({ error: "Réservé aux experts et à l'administrateur." }, { status: 403 });
  const jour = Number(b.jour);
  const erreurs = verifierProcedure({ nom: b.nom, action: b.action, frequence: b.frequence, jour });
  if (erreurs.length) return NextResponse.json({ error: erreurs.join(" ") }, { status: 400 });
  const destinataires = (b.destinataires ?? []).filter(isObjectId).slice(0, 20);
  const p = await prismaSystem.procedureCabinet.create({
    data: { cabinetId: session.cabinetId, nom: b.nom!.trim().slice(0, 120), action: b.action!, frequence: b.frequence!, jour, destinataires, creeParId: session.id, prochainLancementAt: prochainLancement(b.frequence!, jour) },
  });
  return NextResponse.json({ procedure: p }, { status: 201 });
}

// PATCH : activer / suspendre.
export async function PATCH(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!peutConfigurerAgents(session.role)) return NextResponse.json({ error: "Réservé aux experts et à l'administrateur." }, { status: 403 });
  const b = (await req.json().catch(() => null)) as Corps | null;
  if (!b || !isObjectId(b.id ?? "") || typeof b.actif !== "boolean") return NextResponse.json({ error: "id et actif requis." }, { status: 400 });
  const p = await prismaSystem.procedureCabinet.findFirst({ where: { id: b.id, cabinetId: session.cabinetId } });
  if (!p) return NextResponse.json({ error: "Procédure introuvable." }, { status: 404 });
  await prismaSystem.procedureCabinet.update({ where: { id: p.id }, data: { actif: b.actif, ...(b.actif ? { prochainLancementAt: prochainLancement(p.frequence, p.jour) } : {}) } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!peutConfigurerAgents(session.role)) return NextResponse.json({ error: "Réservé aux experts et à l'administrateur." }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isObjectId(id)) return NextResponse.json({ error: "Procédure invalide." }, { status: 400 });
  const r = await prismaSystem.procedureCabinet.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Procédure introuvable." }, { status: 404 });
}
