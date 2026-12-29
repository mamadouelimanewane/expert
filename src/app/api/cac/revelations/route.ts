import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { orientationRevelation, QUESTIONS_REVELATION, SOURCES_REVELATION } from "@/lib/cac/obligations-legales";
import { clientsSousMandat, erreurZod, nomsClients } from "@/lib/cac/serveur";
import { clientDuCabinet } from "@/lib/financement/serveur";

// Registre confidentiel : réservé aux experts et administrateurs.
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [faits, mandats] = await Promise.all([
    prisma.revelationFait.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { decouvertLe: "desc" }, take: 500 }),
    clientsSousMandat(session.cabinetId),
  ]);
  const noms = await nomsClients(session.cabinetId, faits.map((f) => f.clientId));
  return NextResponse.json({
    questions: QUESTIONS_REVELATION, sources: SOURCES_REVELATION,
    mandats: mandats.map((m) => ({ clientId: m.clientId, client: m.client })),
    faits: faits.map((f) => ({ ...f, client: noms.get(f.clientId) ?? "Client", orientation: orientationRevelation((f.analyse as Record<string, string>) ?? {}) })),
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), decouvertLe: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), faits: z.string().trim().min(1).max(8000), qualification: z.string().trim().max(500).optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, p.data.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const mandat = await prisma.mandatCac.findFirst({ where: { cabinetId: session.cabinetId, clientId: p.data.clientId }, select: { id: true } });
  const f = await prisma.revelationFait.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, mandatId: mandat?.id ?? null, decouvertLe: new Date(`${p.data.decouvertLe}T00:00:00Z`), faits: p.data.faits, qualification: p.data.qualification || null, analyse: {}, creeParId: session.id } });
  return NextResponse.json({ fait: f }, { status: 201 });
}
