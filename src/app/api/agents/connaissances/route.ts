import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { controleAgents } from "@/lib/agents/droits-serveur";

const Schema = z.object({
  titre: z.string().trim().min(2).max(160),
  categorie: z.enum(["PROCEDURE", "MODELE", "BAREME", "VOCABULAIRE", "AUTRE"]),
  contenu: z.string().trim().min(5).max(8000),
  actif: z.boolean().default(true),
});

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const fiches = await prismaSystem.connaissanceCabinet.findMany({ where: { cabinetId: session.cabinetId }, orderBy: [{ categorie: "asc" }, { titre: "asc" }], take: 300 });
  return NextResponse.json({ fiches });
}

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const p = Schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Titre, catégorie et contenu sont requis (8 000 caractères au plus)." }, { status: 400 });
  const f = await prismaSystem.connaissanceCabinet.create({ data: { ...p.data, cabinetId: session.cabinetId!, creeParId: session.id } });
  return NextResponse.json(f, { status: 201 });
}

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const b = await req.json().catch(() => ({})) as { id?: string } & Record<string, unknown>;
  if (!isObjectId(b.id)) return NextResponse.json({ error: "Fiche invalide." }, { status: 400 });
  const p = Schema.partial().safeParse(b);
  if (!p.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const r = await prismaSystem.connaissanceCabinet.updateMany({ where: { id: b.id!, cabinetId: session.cabinetId! }, data: p.data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Fiche introuvable." }, { status: 404 });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const refus = await controleAgents(session, "configurer");
  if (refus) return refus;
  const id = new URL(req.url).searchParams.get("id");
  if (!isObjectId(id)) return NextResponse.json({ error: "Fiche invalide." }, { status: 400 });
  const r = await prismaSystem.connaissanceCabinet.deleteMany({ where: { id: id!, cabinetId: session.cabinetId! } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Fiche introuvable." }, { status: 404 });
}
