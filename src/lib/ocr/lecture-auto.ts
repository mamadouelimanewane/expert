import { prismaSystem } from "@/lib/prisma";
import { lireFactureParVision, ocrDataDepuisFacture, type FactureVision } from "@/lib/ocr-vision";
import { enregistrerConsommation, niveauDuCabinet, verifierCredits } from "@/lib/ia/compteur";
import { modeleVision, niveauVision } from "@/lib/ia/tarification";
import { clesDoublon, controlerPiece } from "@/lib/ocr/controles-piece";

// ─────────────────────────────────────────────────────────────────────────────
// Lecture IA d'une pièce + contrôles automatiques + enregistrement.
//
// Utilisé par le dépôt de pièce (lecture lancée d'elle-même, en arrière-plan
// après la réponse) et par le bouton « Relire avec l'IA ». Toutes les écritures
// en base passent par le client système avec un filtre cabinetId EXPLICITE :
// le traitement peut tourner après la réponse HTTP.
// ─────────────────────────────────────────────────────────────────────────────

export type ResultatLecture =
  | { ok: true; ocrData: Record<string, unknown>; lecture: FactureVision; controles: ReturnType<typeof controlerPiece> & { at: string }; modele: string; usage: { input: number; output: number; coutEstimeUSD: number } }
  | { ok: false; raison: string; message: string };

export async function lireEtControlerDocument(p: {
  documentId: string;
  cabinetId: string;
  fichier: Buffer;
  mimeType: string;
  nom: string;
  sens: "achat" | "vente" | null;
  auteur: string;
}): Promise<ResultatLecture> {
  const document = await prismaSystem.document.findFirst({ where: { id: p.documentId, cabinetId: p.cabinetId }, select: { id: true, clientId: true, ocrData: true } });
  if (!document) return { ok: false, raison: "introuvable", message: "Pièce introuvable dans ce cabinet." };

  try {
    await verifierCredits(p.cabinetId);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Crédits IA épuisés.";
    await marquerEchec(p.documentId, p.cabinetId, document.ocrData, message);
    return { ok: false, raison: "credits", message };
  }
  const niveau = await niveauDuCabinet(p.cabinetId);
  const r = await lireFactureParVision(p.fichier, p.mimeType, p.nom, modeleVision(niveau));
  if (r.ok) {
    await enregistrerConsommation({ fonction: "lecture-piece", fournisseur: "anthropic", modele: r.modele, niveau: niveauVision(niveau), jetonsEntree: r.usage.input, jetonsSortie: r.usage.output }, { cabinetId: p.cabinetId, userId: null });
  }
  if (!r.ok) {
    await marquerEchec(p.documentId, p.cabinetId, document.ocrData, r.message);
    return { ok: false, raison: r.raison, message: r.message };
  }

  const L = r.lecture;
  const proposition = ocrDataDepuisFacture(L, p.sens);

  // Doublons dans le dossier : émetteur + numéro, ou émetteur + date + montant.
  const cles = new Set(clesDoublon({ fournisseur: L.fournisseur, numero: L.numero, date: L.date, totalTTC: L.totalTTC }));
  let doublons = 0;
  if (cles.size && document.clientId) {
    const autres = await prismaSystem.document.findMany({
      where: { cabinetId: p.cabinetId, clientId: document.clientId, type: "FACTURE", id: { not: p.documentId } },
      take: 300,
      orderBy: { createdAt: "desc" },
      select: { ocrData: true },
    });
    doublons = autres.filter((a: { ocrData: unknown }) => {
      const f = (a.ocrData as { invoiceData?: { supplier?: string; invoiceNumber?: string; date?: string; totalTTC?: number } } | null)?.invoiceData;
      return f ? clesDoublon({ fournisseur: f.supplier, numero: f.invoiceNumber, date: f.date, totalTTC: f.totalTTC }).some((k) => cles.has(k)) : false;
    }).length;
  }
  const controles = { ...controlerPiece(L, { sens: p.sens, doublons }), at: new Date().toISOString() };

  const ancien = document.ocrData && typeof document.ocrData === "object" && !Array.isArray(document.ocrData) ? (document.ocrData as Record<string, unknown>) : {};
  const versions = Array.isArray(ancien.extractionHistory) ? ancien.extractionHistory : [];
  const ocrData: Record<string, unknown> = {
    ...proposition,
    controles,
    lectureIA: { statut: "TERMINEE", at: new Date().toISOString(), modele: r.modele },
    originalExtraction: ancien.originalExtraction ?? ancien.invoiceData ?? proposition.invoiceData,
    extractionHistory: [...versions, ...(ancien.invoiceData ? [{ at: new Date().toISOString(), origine: ancien.origine ?? "OCR_LOCAL", invoiceData: ancien.invoiceData }] : [])],
    humanReviewHistory: Array.isArray(ancien.humanReviewHistory) ? ancien.humanReviewHistory : [],
    manualReview: { status: "PENDING", resetAt: new Date().toISOString(), reason: "Nouvelle lecture IA à vérifier." },
  };

  await prismaSystem.document.updateMany({ where: { id: p.documentId, cabinetId: p.cabinetId }, data: { status: "PROCESSED", ocrData: ocrData as object, ocrProcessedAt: new Date() } });
  await prismaSystem.auditLog.create({
    data: {
      cabinetId: p.cabinetId,
      action: "PROCESS",
      entity: "DOCUMENT",
      entityId: p.documentId,
      details: `Pièce lue par IA (${r.modele}) — ${p.auteur} : ${p.nom} — ${L.document}${L.manuscrite ? ", manuscrite" : ""}, TTC ${L.totalTTC || "?"} — contrôles : ${controles.verdict}${controles.motifs.length ? ` (${controles.motifs.length} point(s))` : ""}`,
      newValue: { origine: "IA_VISION", modele: r.modele, coutEstimeUSD: r.usage.coutEstimeUSD, verdict: controles.verdict },
    },
  }).catch(() => undefined);

  return { ok: true, ocrData, lecture: L, controles, modele: r.modele, usage: r.usage };
}

/** Lecture impossible : la pièce reste consultable, l'écran propose de relancer. */
async function marquerEchec(documentId: string, cabinetId: string, ocrData: unknown, message: string) {
  const ancien = ocrData && typeof ocrData === "object" && !Array.isArray(ocrData) ? (ocrData as Record<string, unknown>) : {};
  await prismaSystem.document.updateMany({
    where: { id: documentId, cabinetId },
    data: { status: "ERROR", ocrData: { ...ancien, lectureIA: { statut: "ECHEC", at: new Date().toISOString(), message } } as object },
  }).catch(() => undefined);
}
