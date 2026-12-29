import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { supprimerPiece } from "@/lib/stockage-pieces";
import { prioriteCourrier, TYPES_COURRIER } from "@/lib/secretariat/courrier";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const id24 = z.string().regex(/^[0-9a-f]{24}$/i);
const corps = z.object({
  expediteur: z.string().max(200).optional(), objet: z.string().max(300).optional(), resume: z.string().max(3000).nullable().optional(),
  type: z.enum(TYPES_COURRIER.map((t) => t.cle) as [string, ...string[]]).optional(),
  clientId: id24.nullable().optional(), assigneId: id24.nullable().optional(),
  echeance: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priorite: z.enum(["NORMALE", "HAUTE", "URGENTE"]).optional(),
  statut: z.enum(["A_TRAITER", "EN_COURS", "TRAITE", "CLASSE"]).optional(),
});

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const c = await prisma.courrier.findFirst({ where: { id, cabinetId: session.cabinetId } });
  return c ? NextResponse.json({ courrier: { ...c, storageKey: undefined, aFichier: Boolean(c.storageKey) } }) : NextResponse.json({ error: "Courrier introuvable." }, { status: 404 });
}

// PUT : validation ou correction de la lecture, affectation, statut. La priorité suit le type et l'échéance sauf choix explicite.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const c = await prisma.courrier.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!c) return NextResponse.json({ error: "Courrier introuvable." }, { status: 404 });
  if (p.data.clientId && !(await prisma.client.findFirst({ where: { id: p.data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const { echeance, ...reste } = p.data;
  const ech = echeance === undefined ? c.echeance : echeance ? new Date(`${echeance}T00:00:00Z`) : null;
  const priorite = reste.priorite ?? ((reste.type || echeance !== undefined) ? prioriteCourrier(reste.type ?? c.type, ech, new Date()) : undefined);
  await prisma.courrier.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ...reste, ...(echeance !== undefined ? { echeance: ech } : {}), ...(priorite ? { priorite } : {}) } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const c = await prisma.courrier.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { storageKey: true } });
  if (!c) return NextResponse.json({ error: "Courrier introuvable." }, { status: 404 });
  await prisma.courrier.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  if (c.storageKey) await supprimerPiece(c.storageKey).catch(() => {});
  return NextResponse.json({ ok: true });
}
