import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { syntheseRecommandations, SOURCES_CONTROLE } from "@/lib/public/gouvernance";

const sources = Object.keys(SOURCES_CONTROLE) as [string, ...string[]];
const schema = z.object({
  clientId: z.string().min(1), source: z.enum(sources), exercice: z.number().int().min(2000).max(2100), dateEmission: z.string().min(8),
  constat: z.string().trim().min(1).max(2000), recommandation: z.string().trim().min(1).max(2000),
  responsable: z.string().trim().max(200).nullable().optional(), echeance: z.string().nullable().optional(),
});

// Recommandations des organes de contrôle (CAC, Contrôleur financier, Contrôleur d'État, Cour des comptes…).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const recommandations = await prisma.recommandationControle.findMany({ where: { clientId }, orderBy: [{ statut: "asc" }, { echeance: "asc" }], take: 1000 });
  return NextResponse.json({ recommandations, synthese: syntheseRecommandations(recommandations) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const r = await prisma.recommandationControle.create({ data: { ...p.data, dateEmission: new Date(p.data.dateEmission), echeance: p.data.echeance ? new Date(p.data.echeance) : null, cabinetId: session.cabinetId } });
  return NextResponse.json({ recommandation: r }, { status: 201 });
}
