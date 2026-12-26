import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { definitionSchema, MODELES_PLANS } from "@/lib/rh/remuneration";
import { chargerParametres, estDirection } from "@/lib/rh/serveur";

// GET : régimes de rémunération du cabinet et modèles prêts à adapter (direction).
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const plans = await prisma.planRemuneration.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" }, take: 200 });
  return NextResponse.json({ plans, modeles: MODELES_PLANS.map(({ cle, nom, type, description }) => ({ cle, nom, type, description })) });
}

const corps = z.object({ nom: z.string().trim().min(1).max(120).optional(), modele: z.string().max(40).optional(), type: z.enum(["PRIMES", "REPARTITION_ASSOCIES"]).optional() });

// POST : nouveau régime, vierge ou à partir d'un modèle.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const m = r.data.modele ? MODELES_PLANS.find((x) => x.cle === r.data.modele) : undefined;
  if (r.data.modele && !m) return NextResponse.json({ error: "Modèle inconnu." }, { status: 400 });
  const type = m?.type ?? r.data.type ?? "PRIMES";
  const definition = definitionSchema.parse(m?.definition ?? {});
  const plan = await prisma.planRemuneration.create({ data: { cabinetId: session.cabinetId, nom: r.data.nom || m?.nom || "Nouveau régime", type, definition } });
  return NextResponse.json({ plan: { id: plan.id } }, { status: 201 });
}
