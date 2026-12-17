import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { stockerPiece } from "@/lib/stockage-pieces";
import { signatureCoherente } from "@/lib/messagerie/fichiers";

type Params = { params: Promise<{ id: string }> };

// Photo d'un bien compté : rangée dans les documents du client, preuve de
// l'existence et de l'état du bien à la date de l'inventaire.

const TYPES: Record<string, string> = { "image/jpeg": "image/jpeg", "image/jpg": "image/jpeg", "image/png": "image/png", "image/webp": "image/webp" };

export async function POST(request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const c = await prisma.campagneInventaire.findUnique({ where: { id }, select: { id: true, clientId: true, titre: true } });
  if (!c) return NextResponse.json({ error: "Campagne introuvable." }, { status: 404 });
  const form = await request.formData();
  const f = form.get("file");
  if (!(f instanceof File)) return NextResponse.json({ error: "Aucune photo reçue." }, { status: 400 });
  const type = TYPES[f.type];
  if (!type || f.size === 0 || f.size > 8 * 1024 * 1024) return NextResponse.json({ error: "Photo JPG, PNG ou WebP de 8 Mo au plus." }, { status: 400 });
  const contenu = Buffer.from(await f.arrayBuffer());
  if (!signatureCoherente(type, contenu)) return NextResponse.json({ error: "Le fichier n'est pas une image valide." }, { status: 400 });
  const code = String(form.get("code") ?? "bien").replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 60);
  const fileName = `${Date.now()}-inventaire-${code}.${type.split("/")[1]}`;
  const stockage = await stockerPiece(contenu, fileName, type, { originalName: fileName, clientId: c.clientId, source: "INVENTAIRE" });
  const doc = await prisma.document.create({
    data: {
      clientId: c.clientId, fileName, originalName: `Inventaire — ${code}.${type.split("/")[1]}`, fileSize: f.size, mimeType: type,
      storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "", type: "AUTRE", status: "UPLOADED", uploadedById: session.id,
      ocrData: { source: "INVENTAIRE", campagneId: c.id, code },
    },
    select: { id: true },
  });
  await prisma.document.update({ where: { id: doc.id }, data: { fileUrl: `/api/documents/${doc.id}/fichier` } });
  return NextResponse.json({ documentId: doc.id }, { status: 201 });
}
