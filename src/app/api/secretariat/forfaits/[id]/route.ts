import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { schemaForfait } from "@/lib/secretariat/schemas";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = schemaForfait.omit({ clientId: true }).partial().safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const { prochaineDate, ...reste } = p.data;
  const r = await prisma.facturationRecurrente.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ...reste, ...(prochaineDate ? { prochaineDate: new Date(`${prochaineDate}T00:00:00Z`) } : {}) } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Forfait introuvable." }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  // Les factures déjà générées restent ; seul l'abonnement disparaît.
  const r = await prisma.facturationRecurrente.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Forfait introuvable." }, { status: 404 });
}
