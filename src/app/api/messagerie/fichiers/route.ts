import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { stockerPiece } from "@/lib/stockage-pieces";
import { canalVisible } from "@/lib/messagerie/serveur";
import { typeFichierAccepte, signatureCoherente, TAILLE_MAX_FICHIER_MESSAGERIE } from "@/lib/messagerie/fichiers";

// Téléverse une pièce jointe pour une conversation. Le fichier devient un
// document du cabinet (rattaché au client pour une conversation client), donc
// retrouvable dans la GED et téléchargeable par le client sur son portail.

export async function POST(request: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const cabinetId = session.cabinetId!;
  if (Number(request.headers.get("content-length")) > TAILLE_MAX_FICHIER_MESSAGERIE + 1024 * 1024) {
    return NextResponse.json({ error: "Fichier trop volumineux (20 Mo maximum)." }, { status: 413 });
  }
  const form = await request.formData();
  const canalId = String(form.get("canalId") ?? "");
  const canal = await canalVisible(cabinetId, canalId, session.id);
  if (!canal) return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  const f = form.get("file");
  if (!(f instanceof File)) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
  const type = typeFichierAccepte(f.type, f.name);
  if (!type) return NextResponse.json({ error: "Format non accepté : PDF, images, Word, Excel, CSV ou texte." }, { status: 400 });
  if (f.size === 0 || f.size > TAILLE_MAX_FICHIER_MESSAGERIE) return NextResponse.json({ error: "Fichier vide ou trop volumineux (20 Mo maximum)." }, { status: 400 });
  const contenu = Buffer.from(await f.arrayBuffer());
  if (!signatureCoherente(type, contenu)) return NextResponse.json({ error: "Le fichier ne correspond pas à son format." }, { status: 400 });

  const nom = (f.name || "fichier").slice(0, 200);
  const fileName = `${Date.now()}-messagerie-${nom.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
  const stockage = await stockerPiece(contenu, fileName, type, { originalName: nom, cabinetId, clientId: canal.clientId, source: "MESSAGERIE" });
  const doc = await prismaSystem.document.create({
    data: {
      cabinetId, clientId: canal.clientId, fileName, originalName: nom, fileSize: f.size, mimeType: type,
      storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "", type: "AUTRE", status: "UPLOADED", uploadedById: session.id,
      ocrData: { source: "MESSAGERIE", canalId: canal.id },
    },
    select: { id: true },
  });
  await prismaSystem.document.update({ where: { id: doc.id }, data: { fileUrl: `/api/documents/${doc.id}/fichier` } });
  return NextResponse.json({ pieceJointe: { documentId: doc.id, nom, mimeType: type, taille: f.size } }, { status: 201 });
}
