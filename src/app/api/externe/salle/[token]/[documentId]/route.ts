import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { lirePiece } from "@/lib/stockage-pieces";
import { lireContenuDocumentGenere } from "@/lib/generated-document";
import { nomFichierSur } from "@/lib/financement/salle-donnees";
import { ipRequete, journaliserAcces, ouvrirLien } from "@/lib/financement/salle-externe";

type Ctx = { params: Promise<{ token: string; documentId: string }> };

// GET : sert un document de la salle (consultation, ou téléchargement si le lien l'autorise) et le journalise.
export async function GET(req: Request, { params }: Ctx) {
  const { token, documentId } = await params;
  const ip = ipRequete(req);
  const o = await ouvrirLien(token, ip);
  if ("erreur" in o) return NextResponse.json({ error: o.erreur }, { status: o.statut });
  const { lien, salle } = o;
  if (!/^[0-9a-f]{24}$/i.test(documentId) || !salle.documentIds.includes(documentId)) return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
  const doc = await prismaSystem.document.findFirst({ where: { id: documentId, clientId: salle.clientId, cabinetId: lien.cabinetId }, select: { fileName: true, originalName: true, mimeType: true, storageKey: true, ocrData: true } });
  if (!doc) return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
  const genere = !doc.storageKey ? lireContenuDocumentGenere(doc.ocrData) : null;
  const piece = doc.storageKey ? await lirePiece(doc.storageKey, "gridfs") : genere ? null : await lirePiece(doc.fileName, "disque");
  const bytes = genere ?? piece?.contenu;
  if (!bytes) return NextResponse.json({ error: "Le fichier n'est plus disponible." }, { status: 410 });
  const telecharger = new URL(req.url).searchParams.get("download") === "1" && lien.telechargement;
  await journaliserAcces(lien.id, lien.journal, { action: telecharger ? "TELECHARGEMENT" : "OUVERTURE", documentId }, ip);
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": doc.mimeType || piece?.mimeType || "application/octet-stream",
    "Content-Length": String(bytes.length),
    "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(nomFichierSur(doc.originalName || doc.fileName))}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  } });
}
