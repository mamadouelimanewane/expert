import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { MODELES_FOURNIS } from "@/lib/secretariat/modeles";
import { schemaModele } from "@/lib/secretariat/schemas";
import { erreurZod } from "@/lib/cac/serveur";
import { listeClients } from "@/lib/financement/serveur";

// GET : modèles fournis (trames) et modèles propres au cabinet.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [propres, clients] = await Promise.all([
    prisma.modeleCourrier.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { titre: "asc" }, take: 500 }),
    listeClients(session.cabinetId),
  ]);
  return NextResponse.json({ fournis: MODELES_FOURNIS, propres, clients });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = schemaModele.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const m = await prisma.modeleCourrier.create({ data: { ...p.data, cabinetId: session.cabinetId, creeParId: session.id } });
  return NextResponse.json({ modele: m }, { status: 201 });
}
