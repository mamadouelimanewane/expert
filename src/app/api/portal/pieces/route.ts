import { NextRequest, NextResponse, after } from "next/server";
import { emettreWebhook } from "@/lib/webhooks/emettre";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { configEffective } from "@/lib/portail/segments";
import { stockerPiece } from "@/lib/stockage-pieces";
import { visionConfiguree } from "@/lib/ocr-vision";
import { lireEtControlerDocument } from "@/lib/ocr/lecture-auto";
import { MARQUE_PIECE_A_RECLAMER, noteApresReception } from "@/lib/relances/pieces-manquantes";

// Dépôt d'une pièce par le client depuis son portail (photo ou PDF).
// La pièce entre dans la même chaîne que le dépôt cabinet : stockage durable,
// lecture automatique et contrôles, puis validation par un collaborateur.
// Si elle répond à une pièce demandée, la demande est levée.

export const maxDuration = 120;

const TAILLE_MAX = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function signatureValide(type: string, s: Buffer): boolean {
  if (type === "application/pdf") return s.subarray(0, 5).toString("ascii") === "%PDF-";
  if (type === "image/png") return s.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (type === "image/webp") return s.subarray(0, 4).toString("ascii") === "RIFF" && s.subarray(8, 12).toString("ascii") === "WEBP";
  return s.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
}

export async function POST(req: NextRequest) {
  try {
    if (Number(req.headers.get("content-length")) > TAILLE_MAX + 1024 * 1024) {
      return NextResponse.json({ error: "Fichier trop volumineux (10 Mo maximum)." }, { status: 413 });
    }
    const response = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
      const cabinetId: string = owner.cabinetId;
      const clientId: string = owner.id;
      const config = configEffective(owner.portailConfig, { fiscalRegime: owner.fiscalRegime });
      if (!config.modules.includes("depot_pieces")) {
        return NextResponse.json({ error: "Le dépôt de pièces n'est pas ouvert sur ce portail." }, { status: 403 });
      }

      const form = await req.formData();
      const f = form.get("file");
      const file = f instanceof File ? f : null;
      if (!file) return NextResponse.json({ error: "Aucun fichier reçu." }, { status: 400 });
      const type = file.type === "image/jpg" ? "image/jpeg" : file.type;
      if (!TYPES.includes(type)) return NextResponse.json({ error: "Envoyez une photo (JPG, PNG) ou un PDF." }, { status: 400 });
      if (file.size === 0 || file.size > TAILLE_MAX) return NextResponse.json({ error: "Fichier vide ou trop volumineux (10 Mo maximum)." }, { status: 400 });
      const contenu = Buffer.from(await file.arrayBuffer());
      if (!signatureValide(type, contenu.subarray(0, 12))) return NextResponse.json({ error: "Le fichier ne correspond pas à son format." }, { status: 400 });
      const sens = form.get("sens") === "vente" ? "vente" : "achat";
      const pieceIdBrut = form.get("pieceId");
      const pieceId = typeof pieceIdBrut === "string" && /^[a-f0-9]{24}$/i.test(pieceIdBrut) ? pieceIdBrut : null;
      const nomOrigine = (file.name || "piece").slice(0, 200);

      // Le document doit être rattaché à un utilisateur : l'administrateur du
      // cabinet, la provenance réelle (portail client) étant tracée à part.
      const admin = await prismaSystem.user.findFirst({ where: { cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })
        ?? await prismaSystem.user.findFirst({ where: { cabinetId, isActive: true }, select: { id: true } });
      if (!admin) return NextResponse.json({ error: "Cabinet sans utilisateur actif : dépôt impossible." }, { status: 409 });

      const fileName = `${Date.now()}-portail-${nomOrigine.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const stockage = await stockerPiece(contenu, fileName, type, { originalName: nomOrigine, clientId, cabinetId, source: "PORTAIL_CLIENT" });
      const lecture = visionConfiguree();
      const document = await prismaSystem.document.create({
        data: {
          cabinetId, clientId, fileName, originalName: nomOrigine, fileSize: file.size, mimeType: type,
          storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "",
          type: "FACTURE", status: "PROCESSING", uploadedById: admin.id,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ocrData: { sens, source: "PORTAIL_CLIENT", pieceDemandee: pieceId, ...(lecture ? { lectureIA: { statut: "EN_COURS", at: new Date().toISOString() } } : {}) } as any,
        },
        select: { id: true },
      });
      await prismaSystem.document.update({ where: { id: document.id }, data: { fileUrl: `/api/documents/${document.id}/fichier` } });

      let demandeLevee = false;
      if (pieceId) {
        const ligne = await prismaSystem.tpeJournal.findFirst({ where: { id: pieceId, cabinetId, clientId }, select: { id: true, imputationNote: true } });
        if (ligne?.imputationNote?.includes(MARQUE_PIECE_A_RECLAMER)) {
          await prismaSystem.tpeJournal.update({ where: { id: ligne.id }, data: { imputationNote: `${noteApresReception(ligne.imputationNote, new Date())} via portail (document ${document.id})` } });
          demandeLevee = true;
        }
      }

      await prismaSystem.auditLog.create({
        data: { cabinetId, action: "UPLOAD", entity: "DOCUMENT", entityId: document.id, details: `Pièce déposée par le client depuis son portail : ${nomOrigine}${demandeLevee ? " (pièce demandée)" : ""}` },
      }).catch(() => undefined);

      if (lecture) {
        after(async () => {
          try {
            await lireEtControlerDocument({ documentId: document.id, cabinetId, fichier: contenu, mimeType: type, nom: nomOrigine, sens, auteur: "dépôt du client sur son portail" });
          } catch (e) {
            console.error("Lecture automatique (portail) impossible:", e);
          }
        });
      }
      after(() => emettreWebhook(cabinetId, "document.received", { id: document.id, clientId, source: "PORTAIL", type }));
      return NextResponse.json({ ok: true, documentId: document.id, demandeLevee, lecture: lecture ? "EN_COURS" : "MANUELLE" }, { status: 201 });
    });
    return response ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
  } catch (error) {
    console.error("Erreur dépôt portail:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
