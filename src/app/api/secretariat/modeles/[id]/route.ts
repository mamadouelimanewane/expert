import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { schemaModele } from "@/lib/secretariat/schemas";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = schemaModele.partial().safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const r = await prisma.modeleCourrier.updateMany({ where: { id, cabinetId: session.cabinetId }, data: p.data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Modèle introuvable." }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.modeleCourrier.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Modèle introuvable." }, { status: 404 });
}
