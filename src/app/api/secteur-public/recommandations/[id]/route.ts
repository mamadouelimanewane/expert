import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { STATUTS_RECO } from "@/lib/public/gouvernance";

const schema = z.object({ statut: z.enum(STATUTS_RECO).optional(), suivi: z.string().max(2000).nullable().optional(), responsable: z.string().max(200).nullable().optional(), echeance: z.string().nullable().optional() });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { echeance, ...rest } = p.data;
  const r = await prisma.recommandationControle.updateMany({ where: { id }, data: { ...rest, ...(echeance !== undefined ? { echeance: echeance ? new Date(echeance) : null } : {}) } });
  if (!r.count) return NextResponse.json({ error: "Recommandation introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  const r = await prisma.recommandationControle.deleteMany({ where: { id } });
  if (!r.count) return NextResponse.json({ error: "Recommandation introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
