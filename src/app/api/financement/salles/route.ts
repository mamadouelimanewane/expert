import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { etatLien } from "@/lib/financement/salle-donnees";
import { clientDuCabinet, OBJECT_ID } from "@/lib/financement/serveur";

// GET : salles de données d'un client, leurs liens (sans jeton) et les documents disponibles du client.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [salles, documents] = await Promise.all([
    prisma.salleDonnees.findMany({ where: { cabinetId: session.cabinetId, clientId }, orderBy: { createdAt: "desc" } }),
    prisma.document.findMany({ where: { cabinetId: session.cabinetId, clientId }, select: { id: true, originalName: true, fileSize: true, mimeType: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 500 }),
  ]);
  const liens = salles.length ? await prisma.lienSalleDonnees.findMany({ where: { cabinetId: session.cabinetId, salleId: { in: salles.map((s) => s.id) } }, orderBy: { createdAt: "desc" } }) : [];
  const maintenant = new Date();
  return NextResponse.json({
    documents,
    salles: salles.map((s) => ({
      ...s,
      liens: liens.filter((l) => l.salleId === s.id).map(({ jetonEmpreinte: _j, journal, ...l }) => ({ ...l, etat: etatLien(l, maintenant), journal: (Array.isArray(journal) ? journal : []).slice(-30).reverse() })),
    })),
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), nom: z.string().trim().min(1).max(160), documentIds: z.array(z.string().regex(/^[0-9a-f]{24}$/i)).max(300).default([]) });

// POST : nouvelle salle avec les documents choisis (documents du même client uniquement).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  if (!(await clientDuCabinet(session.cabinetId, p.data.clientId))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const docs = await prisma.document.findMany({ where: { cabinetId: session.cabinetId, clientId: p.data.clientId, id: { in: p.data.documentIds } }, select: { id: true } });
  const s = await prisma.salleDonnees.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, nom: p.data.nom, documentIds: docs.map((d) => d.id), creeParId: session.id } });
  return NextResponse.json({ salle: s }, { status: 201 });
}
