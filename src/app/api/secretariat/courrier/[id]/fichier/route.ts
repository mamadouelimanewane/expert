import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { lirePiece } from "@/lib/stockage-pieces";
import { OBJECT_ID } from "@/lib/financement/serveur";
import { nomFichierSur } from "@/lib/financement/salle-donnees";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const c = await prisma.courrier.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { storageKey: true, nomFichier: true, mimeType: true } });
  if (!c?.storageKey) return NextResponse.json({ error: "Aucun fichier." }, { status: 404 });
  const p = await lirePiece(c.storageKey);
  if (!p) return NextResponse.json({ error: "Fichier indisponible." }, { status: 410 });
  return new Response(new Uint8Array(p.contenu), { headers: { "Content-Type": c.mimeType || p.mimeType, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nomFichierSur(c.nomFichier || "courrier"))}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
