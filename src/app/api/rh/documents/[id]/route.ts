import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { lirePiece, supprimerPiece } from "@/lib/stockage-pieces";
import { chargerParametres, droitsSur } from "@/lib/rh/serveur";

async function charger(id: string) {
  const { session, denied } = await requireStaff();
  if (denied) return { denied };
  if (!/^[0-9a-f]{24}$/.test(id)) return { denied: NextResponse.json({ error: "Identifiant invalide." }, { status: 400 }) };
  const doc = await prisma.documentRH.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!doc) return { denied: NextResponse.json({ error: "Document introuvable." }, { status: 404 }) };
  const d = await droitsSur(session, await chargerParametres(session.cabinetId), doc.userId);
  return { session, doc, d };
}

// GET : ouverture ou téléchargement (direction, encadrant ; l'intéressé pour les pièces qui lui sont visibles).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await charger((await params).id);
  if (c.denied) return c.denied;
  if (!(c.d.direction || c.d.encadrant || (c.d.soiMeme && c.doc.visibleCollaborateur))) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const piece = await lirePiece(c.doc.storageKey);
  if (!piece) return NextResponse.json({ error: "Fichier indisponible." }, { status: 410 });
  const telecharger = new URL(req.url).searchParams.get("download") === "1";
  return new NextResponse(new Uint8Array(piece.contenu), { headers: { "Content-Type": c.doc.mimeType, "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(c.doc.nomFichier)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

// DELETE : retrait du document (direction uniquement).
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await charger((await params).id);
  if (c.denied) return c.denied;
  if (!c.d.direction) return NextResponse.json({ error: "Réservé à la direction." }, { status: 403 });
  await prisma.documentRH.delete({ where: { id: c.doc.id } });
  await supprimerPiece(c.doc.storageKey).catch(() => undefined);
  await AuditService.log({ action: "DELETE", entity: "DOCUMENT_RH", entityId: c.doc.id, oldValue: { userId: c.doc.userId, titre: c.doc.titre, categorie: c.doc.categorie }, details: "Document retiré du dossier du collaborateur" });
  return NextResponse.json({ ok: true });
}
