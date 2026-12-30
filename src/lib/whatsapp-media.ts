import { prismaSystem } from "@/lib/prisma";
import { stockerPiece } from "@/lib/stockage-pieces";
import { visionConfiguree } from "@/lib/ocr-vision";

// Pièces reçues par WhatsApp (photo de reçu, facture en PDF) : téléchargées depuis l'API Meta, enregistrées dans le
// dossier du client comme un dépôt sur le portail, puis lues automatiquement si la lecture est configurée.
// Aucune écriture n'est passée sans contrôle du cabinet.

export const TYPES_WHATSAPP = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const TAILLE_MAX_WHATSAPP = 10 * 1024 * 1024;

export function signatureFichierValide(type: string, s: Buffer): boolean {
  if (type === "application/pdf") return s.subarray(0, 4).toString("latin1") === "%PDF";
  if (type === "image/jpeg") return s[0] === 0xff && s[1] === 0xd8;
  if (type === "image/png") return s[0] === 0x89 && s.subarray(1, 4).toString("latin1") === "PNG";
  if (type === "image/webp") return s.subarray(0, 4).toString("latin1") === "RIFF" && s.subarray(8, 12).toString("latin1") === "WEBP";
  return false;
}

/** Télécharge un média WhatsApp (deux appels à l'API Meta : adresse puis contenu). */
export async function telechargerMediaMeta(mediaId: string): Promise<{ contenu: Buffer; mimeType: string } | { erreur: string }> {
  const jeton = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!jeton) return { erreur: "WHATSAPP_ACCESS_TOKEN absent" };
  if (!/^[0-9A-Za-z_-]{5,64}$/.test(mediaId)) return { erreur: "identifiant de média invalide" };
  const meta = await fetch(`https://graph.facebook.com/v21.0/${mediaId}`, { headers: { Authorization: `Bearer ${jeton}` } });
  if (!meta.ok) return { erreur: `média introuvable (${meta.status})` };
  const info = (await meta.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!info.url || !info.url.startsWith("https://")) return { erreur: "adresse du média absente" };
  const mimeType = (info.mime_type ?? "").split(";")[0].trim();
  if (!TYPES_WHATSAPP.includes(mimeType)) return { erreur: `format non accepté (${mimeType || "inconnu"})` };
  if (info.file_size && info.file_size > TAILLE_MAX_WHATSAPP) return { erreur: "fichier trop volumineux" };
  const r = await fetch(info.url, { headers: { Authorization: `Bearer ${jeton}` } });
  if (!r.ok) return { erreur: `téléchargement impossible (${r.status})` };
  const contenu = Buffer.from(await r.arrayBuffer());
  if (!contenu.length || contenu.length > TAILLE_MAX_WHATSAPP) return { erreur: "fichier vide ou trop volumineux" };
  if (!signatureFichierValide(mimeType, contenu)) return { erreur: "le fichier ne correspond pas à son format" };
  return { contenu, mimeType };
}

/** Enregistre la pièce dans le dossier du client ; renvoie l'identifiant du document et si une lecture suit. */
export async function deposerPieceWhatsApp(o: { cabinetId: string; clientId: string; contenu: Buffer; mimeType: string; nom: string; legende: string | null; telephone: string }) {
  const admin = await prismaSystem.user.findFirst({ where: { cabinetId: o.cabinetId, role: "ADMIN", isActive: true }, select: { id: true } })
    ?? await prismaSystem.user.findFirst({ where: { cabinetId: o.cabinetId, isActive: true }, select: { id: true } });
  if (!admin) return null;
  const nomOrigine = o.nom.slice(0, 200);
  const fileName = `${Date.now()}-whatsapp-${nomOrigine.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
  const stockage = await stockerPiece(o.contenu, fileName, o.mimeType, { originalName: nomOrigine, clientId: o.clientId, cabinetId: o.cabinetId, source: "WHATSAPP" });
  const lecture = visionConfiguree();
  const sens: "vente" | "achat" = /vente|encaiss|reçu de|client/i.test(o.legende ?? "") ? "vente" : "achat";
  const d = await prismaSystem.document.create({
    data: {
      cabinetId: o.cabinetId, clientId: o.clientId, fileName, originalName: nomOrigine, fileSize: o.contenu.length, mimeType: o.mimeType,
      storageKey: stockage.support === "gridfs" ? stockage.cle : null, fileUrl: "", type: "FACTURE", status: "PROCESSING", uploadedById: admin.id,
      ocrData: { sens, source: "WHATSAPP", legende: o.legende, ...(lecture ? { lectureIA: { statut: "EN_COURS", at: new Date().toISOString() } } : {}) } as object,
    },
    select: { id: true },
  });
  await prismaSystem.document.update({ where: { id: d.id }, data: { fileUrl: `/api/documents/${d.id}/fichier` } });
  await prismaSystem.auditLog.create({ data: { cabinetId: o.cabinetId, action: "UPLOAD", entity: "DOCUMENT", entityId: d.id, details: `Pièce reçue par WhatsApp du ${o.telephone.slice(0, -4).replace(/\d/g, "•")}${o.telephone.slice(-4)} : ${nomOrigine}` } }).catch(() => undefined);
  return { documentId: d.id, lecture, sens };
}
