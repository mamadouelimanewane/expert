import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refusSiArrete } from "@/lib/public/arrete";
import { execution, executionCsv, phase } from "@/lib/public/budget";

// Budget d'un établissement public ou d'une agence : lignes, opérations et situation d'exécution.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const [lignes, operations] = await Promise.all([
    prisma.ligneBudgetPublic.findMany({ where: { clientId, exercice }, orderBy: [{ nature: "asc" }, { code: "asc" }] }),
    prisma.operationBudgetPublic.findMany({ where: { clientId, exercice }, orderBy: { numero: "desc" }, take: 2000 }),
  ]);
  const ex = execution(lignes, operations);
  if (u.searchParams.get("format") === "csv") {
    return new NextResponse("\uFEFF" + executionCsv(ex), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="execution-budgetaire-${exercice}.csv"` } });
  }
  return NextResponse.json({ exercice, lignes, operations: operations.map((o) => ({ ...o, phase: phase(o) })), execution: ex });
}

const schema = z.object({ clientId: z.string().min(1), exercice: z.number().int().min(2000).max(2100), nature: z.enum(["DEPENSE", "RECETTE"]), code: z.string().trim().min(1).max(30), libelle: z.string().trim().min(1).max(200), creditInitial: z.number().nonnegative() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const arrete = await refusSiArrete(p.data.clientId, p.data.exercice);
  if (arrete) return arrete;
  const doublon = await prisma.ligneBudgetPublic.findFirst({ where: { clientId: p.data.clientId, exercice: p.data.exercice, nature: p.data.nature, code: p.data.code }, select: { id: true } });
  if (doublon) return NextResponse.json({ error: "Cette ligne existe déjà pour l'exercice." }, { status: 409 });
  const ligne = await prisma.ligneBudgetPublic.create({ data: { ...p.data, cabinetId: session.cabinetId } });
  return NextResponse.json({ ligne }, { status: 201 });
}
