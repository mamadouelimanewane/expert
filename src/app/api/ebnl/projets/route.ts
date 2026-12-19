import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { RUBRIQUES_TYPES } from "@/lib/ebnl/regles";

const schema = z.object({
  clientId: z.string().min(1), code: z.string().trim().min(1).max(40), intitule: z.string().trim().min(1).max(200), bailleur: z.string().trim().min(1).max(200),
  devise: z.string().trim().length(3).default("XOF"), tauxChange: z.number().positive().default(1), montantConvention: z.number().nonnegative().default(0),
  dateDebut: z.string().optional(), dateFin: z.string().optional(), fraisGestionPct: z.number().min(0).max(100).default(0),
});

// Projets et conventions de financement d'un client association / ONG.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const projets = await prisma.projetFinance.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ projets });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const projet = await prisma.projetFinance.create({ data: { ...p.data, cabinetId: session.cabinetId, devise: p.data.devise.toUpperCase(), dateDebut: p.data.dateDebut ? new Date(p.data.dateDebut) : null, dateFin: p.data.dateFin ? new Date(p.data.dateFin) : null, lignes: RUBRIQUES_TYPES } });
  return NextResponse.json({ projet }, { status: 201 });
}
