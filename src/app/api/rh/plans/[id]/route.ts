import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { definitionSchema, INDICATEURS } from "@/lib/rh/remuneration";
import { chargerParametres, estDirection } from "@/lib/rh/serveur";

async function acces(id: string) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return { denied };
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return { denied: NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 }) };
  if (!/^[0-9a-f]{24}$/.test(id)) return { denied: NextResponse.json({ error: "Identifiant invalide." }, { status: 400 }) };
  const plan = await prisma.planRemuneration.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!plan) return { denied: NextResponse.json({ error: "Régime introuvable." }, { status: 404 }) };
  return { session, plan };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces((await params).id);
  if (a.denied) return a.denied;
  const calculs = await prisma.calculRemuneration.findMany({ where: { cabinetId: a.session.cabinetId, planId: a.plan.id }, orderBy: { debut: "desc" }, take: 100, select: { id: true, libelle: true, debut: true, fin: true, total: true, statut: true, updatedAt: true } });
  return NextResponse.json({ plan: { ...a.plan, definition: definitionSchema.parse(a.plan.definition ?? {}) }, calculs, indicateurs: INDICATEURS });
}

const corps = z.object({ nom: z.string().trim().min(1).max(120).optional(), actif: z.boolean().optional(), definition: definitionSchema.optional() });

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces((await params).id);
  if (a.denied) return a.denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const ids = r.data.definition?.regles.map((x) => x.id) ?? [];
  if (new Set(ids).size !== ids.length) return NextResponse.json({ error: "Deux règles portent le même identifiant." }, { status: 400 });
  const plan = await prisma.planRemuneration.update({ where: { id: a.plan.id }, data: r.data });
  await AuditService.log({ action: "UPDATE", entity: "PLAN_REMUNERATION", entityId: plan.id, oldValue: { nom: a.plan.nom, actif: a.plan.actif, definition: a.plan.definition }, newValue: r.data, details: `Régime de rémunération « ${plan.nom} » modifié` });
  return NextResponse.json({ plan });
}
