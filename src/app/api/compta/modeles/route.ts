import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { modeleDepuisLignes } from "@/lib/compta/saisie-guidee";
import { ligneSchema } from "@/lib/compta/serveur";

// Modèles d'écriture : propres au dossier ou communs au cabinet.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  const modeles = await prisma.modeleEcriture.findMany({ where: { OR: [{ clientId: null }, ...(clientId && OBJECT_ID.test(clientId) ? [{ clientId }] : [])] }, orderBy: { nom: "asc" }, take: 500 });
  return NextResponse.json({ modeles });
}

const schema = z.object({ clientId: zId.nullable(), nom: z.string().trim().min(1).max(80), journal: z.string().trim().min(1).max(6), libelle: z.string().trim().min(1).max(200), lignes: z.array(ligneSchema).min(2).max(50) });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (p.data.clientId && !(await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const m = await prisma.modeleEcriture.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, nom: p.data.nom, journal: p.data.journal, libelle: p.data.libelle, lignes: modeleDepuisLignes(p.data.lignes) } });
  return NextResponse.json({ modele: m }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requis." }, { status: 400 });
  await prisma.modeleEcriture.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
