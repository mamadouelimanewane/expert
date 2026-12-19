import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { capital, controleQuoteParts } from "@/lib/formes/groupements";

const champs = { nom: z.string().trim().min(1).max(200), qualite: z.enum(["PERSONNE_PHYSIQUE", "PERSONNE_MORALE"]).default("PERSONNE_PHYSIQUE"), ninea: z.string().trim().max(40).nullable().optional(), quotePart: z.number().min(0).max(100).default(0), parts: z.number().int().min(0).default(0), valeurPart: z.number().min(0).default(0), partsLiberees: z.number().int().min(0).default(0), dateEntree: z.string().nullable().optional(), dateSortie: z.string().nullable().optional() };
const creation = z.object({ clientId: z.string().min(1), ...champs });
const maj = z.object({ id: z.string().min(1), ...Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, (v as z.ZodTypeAny).optional()])) });
const dates = (d: Record<string, unknown>) => ({ ...d, ...(d.dateEntree !== undefined ? { dateEntree: d.dateEntree ? new Date(String(d.dateEntree)) : null } : {}), ...(d.dateSortie !== undefined ? { dateSortie: d.dateSortie ? new Date(String(d.dateSortie)) : null } : {}) });

// Membres d'un GIE, coopérateurs, associés d'une société de personnes ou d'une société civile.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const membres = await prisma.membreEntite.findMany({ where: { clientId }, orderBy: [{ dateSortie: "asc" }, { nom: "asc" }] });
  return NextResponse.json({ membres, capital: capital(membres), quoteParts: controleQuoteParts(membres) });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = creation.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (p.data.partsLiberees > p.data.parts) return NextResponse.json({ error: "Les parts libérées ne peuvent dépasser les parts souscrites." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const membre = await prisma.membreEntite.create({ data: { ...dates(p.data), cabinetId: session.cabinetId } as never });
  return NextResponse.json({ membre }, { status: 201 });
}

export async function PATCH(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = maj.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { id, ...rest } = p.data as { id: string } & Record<string, unknown>;
  const r = await prisma.membreEntite.updateMany({ where: { id }, data: dates(rest) });
  if (!r.count) return NextResponse.json({ error: "Membre introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const r = await prisma.membreEntite.deleteMany({ where: { id } });
  if (!r.count) return NextResponse.json({ error: "Membre introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
