import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { ETAPES_ACCUEIL } from "@/lib/secretariat/accueil";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const corps = z.object({ etape: z.enum(ETAPES_ACCUEIL.map((e) => e.cle) as [string, ...string[]]), fait: z.boolean() });

// PUT : coche ou décoche une étape faite à la main.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const pa = await prisma.parcoursAccueil.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { etapes: true } });
  if (!pa) return NextResponse.json({ error: "Parcours introuvable." }, { status: 404 });
  const etapes = { ...((pa.etapes && typeof pa.etapes === "object" ? pa.etapes : {}) as Record<string, unknown>) };
  if (p.data.fait) etapes[p.data.etape] = { faitLe: new Date().toISOString(), parId: session.id };
  else delete etapes[p.data.etape];
  await prisma.parcoursAccueil.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { etapes: etapes as object } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.parcoursAccueil.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Parcours introuvable." }, { status: 404 });
}
