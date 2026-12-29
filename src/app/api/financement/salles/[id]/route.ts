import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const corps = z.object({ nom: z.string().trim().min(1).max(160).optional(), documentIds: z.array(z.string().regex(/^[0-9a-f]{24}$/i)).max(300).optional() });

// PUT : renommer la salle ou changer ses documents (seuls ceux du client de la salle sont retenus).
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const s = await prisma.salleDonnees.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!s) return NextResponse.json({ error: "Salle introuvable." }, { status: 404 });
  const documentIds = p.data.documentIds ? (await prisma.document.findMany({ where: { cabinetId: session.cabinetId, clientId: s.clientId, id: { in: p.data.documentIds } }, select: { id: true } })).map((d) => d.id) : undefined;
  await prisma.salleDonnees.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ...(p.data.nom ? { nom: p.data.nom } : {}), ...(documentIds ? { documentIds } : {}) } });
  return NextResponse.json({ ok: true });
}

// DELETE : ferme la salle et tous ses liens.
export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.salleDonnees.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  if (!r.count) return NextResponse.json({ error: "Salle introuvable." }, { status: 404 });
  await prisma.lienSalleDonnees.deleteMany({ where: { salleId: id, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
