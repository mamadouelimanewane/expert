import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { recoMaj, SOURCES_CONSEIL } from "@/lib/conseil/recommandations-schema";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const filtre = (id: string, cabinetId: string | null | undefined) => ({ id, cabinetId, source: { in: [...SOURCES_CONSEIL] } });

export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = recoMaj.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const { echeance, ...reste } = p.data;
  const r = await prisma.recommandationControle.updateMany({ where: filtre(id, session.cabinetId), data: { ...reste, ...(echeance !== undefined ? { echeance: echeance ? new Date(`${echeance}T00:00:00Z`) : null } : {}) } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Recommandation introuvable." }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.recommandationControle.deleteMany({ where: filtre(id, session.cabinetId) });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Recommandation introuvable." }, { status: 404 });
}
