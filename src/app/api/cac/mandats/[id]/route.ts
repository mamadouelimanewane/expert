import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Mandat introuvable." }, { status: 404 });
  const m = await prisma.mandatCac.findUnique({ where: { id }, select: { id: true } });
  if (!m) return NextResponse.json({ error: "Mandat introuvable." }, { status: 404 });
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  if (["ACTIF", "TERMINE", "DEMISSION", "NON_RENOUVELE"].includes(String(b.statut))) data.statut = b.statut;
  if (typeof b.nbExercices === "number" && b.nbExercices >= 1 && b.nbExercices <= 12) data.nbExercices = Math.round(b.nbExercices);
  if (typeof b.honorairesAnnuels === "number" && b.honorairesAnnuels >= 0) data.honorairesAnnuels = b.honorairesAnnuels;
  for (const k of ["associeSignataire", "coCommissaire", "notes"]) if (typeof b[k] === "string") data[k] = (b[k] as string).trim().slice(0, 2000) || null;
  if (!Object.keys(data).length) return NextResponse.json({ error: "Rien à modifier." }, { status: 400 });
  await prisma.mandatCac.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_r: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Mandat introuvable." }, { status: 404 });
  await prisma.mandatCac.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
