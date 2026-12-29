import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { QUESTIONS_REVELATION } from "@/lib/cac/obligations-legales";
import { erreurZod } from "@/lib/cac/serveur";
import { OBJECT_ID } from "@/lib/financement/serveur";

type Ctx = { params: Promise<{ id: string }> };
const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const corps = z.object({
  analyse: z.record(z.string().max(40), z.enum(["OUI", "NON", ""])).optional(),
  statut: z.enum(["A_ANALYSER", "A_REVELER", "NON_REVELE", "REVELE"]).optional(),
  motifDecision: z.string().max(4000).optional(),
  destinataire: z.string().max(300).optional(),
  revelLe: jour.nullable().optional(),
  reference: z.string().max(200).optional(),
  qualification: z.string().max(500).optional(),
});

export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const f = await prisma.revelationFait.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!f) return NextResponse.json({ error: "Fait introuvable." }, { status: 404 });
  const { analyse, revelLe, ...reste } = p.data;
  if (reste.statut === "NON_REVELE" && !(reste.motifDecision ?? f.motifDecision ?? "").trim()) return NextResponse.json({ error: "Motivez la décision de ne pas révéler." }, { status: 400 });
  if (reste.statut === "REVELE" && !(revelLe ?? (f.revelLe ? "x" : ""))) return NextResponse.json({ error: "Indiquez la date de la révélation." }, { status: 400 });
  await prisma.revelationFait.updateMany({ where: { id, cabinetId: session.cabinetId }, data: {
    ...reste,
    ...(analyse ? { analyse: Object.fromEntries(Object.entries({ ...((f.analyse as object) ?? {}), ...analyse }).filter(([k]) => QUESTIONS_REVELATION.some((q) => q.cle === k))) } : {}),
    ...(revelLe !== undefined ? { revelLe: revelLe ? new Date(`${revelLe}T00:00:00Z`) : null } : {}),
  } });
  return NextResponse.json({ ok: true });
}
