import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";

// Commentaires de travail sur les écritures (questions entre collaborateurs, points à revoir).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), ecritureId = u.searchParams.get("ecritureId");
  if (!clientId || !OBJECT_ID.test(clientId) || (ecritureId && !OBJECT_ID.test(ecritureId))) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const commentaires = await prisma.commentaireEcriture.findMany({ where: { clientId, ...(ecritureId ? { ecritureId } : { resolu: false }) }, orderBy: { createdAt: "asc" }, take: 500 });
  return NextResponse.json({ commentaires });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = z.object({ clientId: zId, ecritureId: zId, texte: z.string().trim().min(1).max(2000), visibleClient: z.boolean().default(false) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (!(await prisma.ecritureComptable.findFirst({ where: { id: p.data.ecritureId, clientId: p.data.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Écriture introuvable." }, { status: 404 });
  const c = await prisma.commentaireEcriture.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, ecritureId: p.data.ecritureId, auteurId: session.id, auteur: session.email ?? "Collaborateur", texte: p.data.texte, visibleClient: p.data.visibleClient } });
  return NextResponse.json({ commentaire: c }, { status: 201 });
}

export async function PATCH(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const p = z.object({ clientId: zId, id: zId, resolu: z.boolean() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const r = await prisma.commentaireEcriture.updateMany({ where: { id: p.data.id, clientId: p.data.clientId }, data: { resolu: p.data.resolu } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
}
