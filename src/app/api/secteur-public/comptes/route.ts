import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { compteAdministratif, compteDeGestion, concordance } from "@/lib/public/budget";

// Comptes de fin d'exercice d'un établissement public : compte administratif, compte de gestion, concordance.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const [lignes, operations, ex] = await Promise.all([
    prisma.ligneBudgetPublic.findMany({ where: { clientId, exercice }, orderBy: [{ nature: "asc" }, { code: "asc" }] }),
    prisma.operationBudgetPublic.findMany({ where: { clientId, exercice }, take: 5000 }),
    prisma.exerciceBudgetPublic.findFirst({ where: { clientId, exercice } }),
  ]);
  const ca = compteAdministratif(lignes, operations);
  const cg = compteDeGestion(lignes, operations, ex?.tresorerieDebut ?? 0);
  return NextResponse.json({ exercice, tresorerieDebut: ex?.tresorerieDebut ?? 0, arreteLe: ex?.arreteLe ?? null, compteAdministratif: ca, compteDeGestion: cg, concordance: concordance(ca, cg) });
}

const schema = z.object({ clientId: z.string().min(1), exercice: z.number().int().min(2000).max(2100), tresorerieDebut: z.number().optional(), arreter: z.boolean().optional() });

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, tresorerieDebut, arreter } = p.data;
  if (arreter && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "L'arrêté des comptes revient à un expert ou un administrateur." }, { status: 403 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const ex = await prisma.exerciceBudgetPublic.findFirst({ where: { clientId, exercice } });
  if (ex?.arreteLe && tresorerieDebut !== undefined) return NextResponse.json({ error: "Les comptes de cet exercice sont arrêtés." }, { status: 409 });
  const data = { ...(tresorerieDebut !== undefined ? { tresorerieDebut } : {}), ...(arreter ? { arreteLe: new Date() } : {}) };
  if (ex) await prisma.exerciceBudgetPublic.update({ where: { id: ex.id }, data });
  else await prisma.exerciceBudgetPublic.create({ data: { clientId, exercice, cabinetId: session.cabinetId, ...data } });
  return NextResponse.json({ ok: true });
}
