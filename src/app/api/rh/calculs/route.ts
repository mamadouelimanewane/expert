import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { executerCalcul, saisiesSchema } from "@/lib/rh/calcul-serveur";
import { chargerParametres, estDirection } from "@/lib/rh/serveur";

const corps = z.object({
  planId: z.string().regex(/^[0-9a-f]{24}$/),
  libelle: z.string().trim().min(1).max(120),
  debut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  saisies: saisiesSchema.default({ indicateursManuels: {}, ajustements: {} }),
  simulation: z.boolean().default(false),
});

// POST : calcule un régime sur une période (brouillon enregistré, ou simple simulation).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const b = r.data;
  const debut = new Date(`${b.debut}T00:00:00Z`), fin = new Date(`${b.fin}T23:59:59Z`);
  if (fin < debut) return NextResponse.json({ error: "La fin précède le début." }, { status: 400 });
  const plan = await prisma.planRemuneration.findFirst({ where: { id: b.planId, cabinetId: session.cabinetId } });
  if (!plan) return NextResponse.json({ error: "Régime introuvable." }, { status: 404 });
  const res = await executerCalcul(session.cabinetId, plan, debut, fin, b.saisies);
  if (b.simulation) return NextResponse.json({ calcul: { ...res, statut: "SIMULATION" } });
  const c = await prisma.calculRemuneration.create({ data: { cabinetId: session.cabinetId, planId: plan.id, libelle: b.libelle, debut, fin, saisies: b.saisies, resultats: res, total: res.total } });
  return NextResponse.json({ calcul: { id: c.id } }, { status: 201 });
}
