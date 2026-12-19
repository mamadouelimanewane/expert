import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

const schema = z.object({ clientId: z.string().min(1), organe: z.enum(["CONSEIL", "COMITE_AUDIT", "COMITE_REMUNERATION", "ASSEMBLEE"]), date: z.string().min(8), objet: z.string().trim().min(1).max(300), pvSigne: z.boolean().default(false) });

// Réunions des organes de gouvernance d'une entité publique.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const reunion = await prisma.reunionGouvernance.create({ data: { ...p.data, date: new Date(p.data.date), cabinetId: session.cabinetId } });
  return NextResponse.json({ reunion }, { status: 201 });
}

export async function PATCH(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { id?: string; pvSigne?: boolean };
  if (!b.id || typeof b.pvSigne !== "boolean") return NextResponse.json({ error: "id et pvSigne requis." }, { status: 400 });
  const r = await prisma.reunionGouvernance.updateMany({ where: { id: b.id }, data: { pvSigne: b.pvSigne } });
  if (!r.count) return NextResponse.json({ error: "Réunion introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const r = await prisma.reunionGouvernance.deleteMany({ where: { id } });
  if (!r.count) return NextResponse.json({ error: "Réunion introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
