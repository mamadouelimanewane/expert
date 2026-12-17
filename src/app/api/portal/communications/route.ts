import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { validerContenu } from "@/lib/messagerie/regles";
import { canalClient, marquerLu, publierMessage, type PieceJointe } from "@/lib/messagerie/serveur";
import { signatureCoherente, typeFichierAccepte, TAILLE_MAX_FICHIER_MESSAGERIE } from "@/lib/messagerie/fichiers";
import { stockerPiece } from "@/lib/stockage-pieces";

// Conversation du client avec son cabinet, vue depuis le portail.
// C'est la même conversation que « Clients » dans la messagerie du cabinet ;
// les notes internes des collaborateurs n'en sortent jamais.

type Ligne = { id: string; auteurType: string; auteurNom: string; contenu: string; piecesJointes: unknown; supprimeAt: Date | null; createdAt: Date; majAt: Date; visio?: unknown };

function versPortail(m: Ligne, token: string) {
  const pj = !m.supprimeAt && Array.isArray(m.piecesJointes) ? (m.piecesJointes as PieceJointe[]) : [];
  return {
    id: m.id,
    sender: m.auteurType === "CLIENT" ? "client" : "accountant",
    auteur: m.auteurType === "CLIENT" ? "Vous" : m.auteurNom,
    text: m.supprimeAt ? "Message supprimé" : m.contenu,
    supprime: !!m.supprimeAt,
    piecesJointes: pj.map((p) => ({ nom: p.nom, taille: p.taille, url: `/api/portal/documents/${p.documentId}?token=${encodeURIComponent(token)}` })),
    visio: !m.supprimeAt && !!m.visio,
    at: m.createdAt.toISOString(),
    time: m.createdAt.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" }),
  };
}

export async function GET(req: Request) {
  try {
    const token = portalTokenFromRequest(req);
    const response = await withPortalClient(token, async (client) => {
      const cabinetId: string = client.cabinetId;
      const canal = await canalClient(cabinetId, client.id);
      if (!canal) return NextResponse.json({ messages: [] });
      const maintenant = new Date();
      const apres = new URL(req.url).searchParams.get("apres");
      const depuis = apres && !Number.isNaN(Date.parse(apres)) ? new Date(apres) : null;
      const lignes = (await prismaSystem.messageCanal.findMany({
        where: { cabinetId, canalId: canal.id, interne: false, ...(depuis ? { majAt: { gt: depuis } } : {}) },
        orderBy: { createdAt: "desc" },
        take: 200,
      })) as Ligne[];
      await marquerLu(cabinetId, canal.id, "client");
      return NextResponse.json({ messages: lignes.reverse().map((m) => versPortail(m, token ?? "")), serveurAt: maintenant.toISOString() });
    });
    return response ?? NextResponse.json({ error: "Portail introuvable ou désactivé" }, { status: 401 });
  } catch (error) {
    console.error("Erreur GET portail communications:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const token = portalTokenFromRequest(req);
    if (Number(req.headers.get("content-length")) > TAILLE_MAX_FICHIER_MESSAGERIE + 1024 * 1024) {
      return NextResponse.json({ error: "Fichier trop volumineux (20 Mo maximum)." }, { status: 413 });
    }
    const multipart = (req.headers.get("content-type") ?? "").includes("multipart/form-data");
    let texte = "";
    let fichier: File | null = null;
    if (multipart) {
      const form = await req.formData();
      texte = String(form.get("text") ?? "");
      const f = form.get("file");
      fichier = f instanceof File && f.size > 0 ? f : null;
    } else {
      const body = await req.json().catch(() => ({}));
      texte = typeof body.text === "string" ? body.text : "";
    }

    const response = await withPortalClient(token, async (client) => {
      const cabinetId: string = client.cabinetId;
      const canal = await canalClient(cabinetId, client.id);
      if (!canal) return NextResponse.json({ error: "Conversation indisponible." }, { status: 404 });

      const piecesJointes: PieceJointe[] = [];
      if (fichier) {
        const type = typeFichierAccepte(fichier.type, fichier.name);
        if (!type) return NextResponse.json({ error: "Format non accepté : PDF, images, Word, Excel, CSV ou texte." }, { status: 400 });
        if (fichier.size > TAILLE_MAX_FICHIER_MESSAGERIE) return NextResponse.json({ error: "Fichier trop volumineux (20 Mo maximum)." }, { status: 400 });
        const contenu = Buffer.from(await fichier.arrayBuffer());
        if (!signatureCoherente(type, contenu)) return NextResponse.json({ error: "Le fichier ne correspond pas à son format." }, { status: 400 });
        const admin = await prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })
          ?? await prismaSystem.user.findFirst({ where: { cabinetId, isActive: true }, select: { id: true } });
        if (!admin) return NextResponse.json({ error: "Cabinet sans utilisateur actif." }, { status: 409 });
        const nom = (fichier.name || "fichier").slice(0, 200);
        const fileName = `${Date.now()}-portail-message-${nom.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
        const stockage = await stockerPiece(contenu, fileName, type, { originalName: nom, cabinetId, clientId: client.id, source: "PORTAIL_MESSAGERIE" });
        const doc = await prismaSystem.document.create({
          data: {
            cabinetId, clientId: client.id, fileName, originalName: nom, fileSize: fichier.size, mimeType: type,
            storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "", type: "AUTRE", status: "UPLOADED", uploadedById: admin.id,
            ocrData: { source: "PORTAIL_MESSAGERIE", canalId: canal.id },
          },
          select: { id: true },
        });
        await prismaSystem.document.update({ where: { id: doc.id }, data: { fileUrl: `/api/documents/${doc.id}/fichier` } });
        piecesJointes.push({ documentId: doc.id, nom, mimeType: type, taille: fichier.size });
      }

      const v = validerContenu(texte || (piecesJointes.length ? "📎 Pièce jointe" : ""));
      if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });
      const message = await publierMessage({ cabinetId, canal, auteur: { type: "CLIENT", nom: canal.nom }, contenu: v.contenu, piecesJointes });
      return NextResponse.json({ message: versPortail(message as Ligne, token ?? "") }, { status: 201 });
    });
    return response ?? NextResponse.json({ error: "Portail introuvable ou désactivé" }, { status: 401 });
  } catch (error) {
    console.error("Erreur POST portail communications:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
