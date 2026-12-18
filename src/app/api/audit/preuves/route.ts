import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { parseBody } from "@/lib/validation";
import { statutPreuve } from "@/lib/audit/controle-etats";

// Chaque chiffre relié à sa pièce : une écriture (ou un solde) est rattachée
// au document qui la justifie ; le montant de la pièce (lu par l'OCR ou saisi)
// est rapproché du montant comptabilisé.

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const compte = (u.searchParams.get("compte") ?? "").replace(/\D/g, "");
  if (!objectId.safeParse(clientId).success) return NextResponse.json({ error: "Dossier requis." }, { status: 400 });
  const liens = await prisma.lienPreuve.findMany({
    where: { cabinetId: session.cabinetId, clientId, ...(compte ? { compte: { startsWith: compte } } : {}) },
    orderBy: { createdAt: "desc" }, take: 1000,
  });
  const docs = await prisma.document.findMany({ where: { cabinetId: session.cabinetId, id: { in: [...new Set(liens.map((l) => l.documentId))] } }, select: { id: true, originalName: true, fileName: true } });
  const noms = new Map(docs.map((d) => [d.id, d.originalName || d.fileName]));
  const stats = { total: liens.length, concordants: liens.filter((l) => l.statut === "CONCORDANT").length, ecarts: liens.filter((l) => l.statut === "ECART").length };
  return NextResponse.json({ stats, liens: liens.map((l) => ({ ...l, document: noms.get(l.documentId) ?? "Document supprimé", url: `/api/documents/${l.documentId}/fichier` })) });
}

const creation = z.object({
  clientId: objectId, compte: z.string().regex(/^\d{2,10}$/), ecritureId: objectId.optional(), dateEcriture: z.string().max(10).optional(),
  libelle: z.string().trim().min(1).max(300), montantEcriture: z.number().finite(), documentId: objectId,
  montantPiece: z.number().finite().nullable().optional(), note: z.string().trim().max(1000).optional(),
});

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, creation);
  if (invalid) return invalid;
  const doc = await prisma.document.findFirst({ where: { id: data.documentId, cabinetId: session.cabinetId, clientId: data.clientId }, select: { id: true, ocrData: true } });
  if (!doc) return NextResponse.json({ error: "Document introuvable dans ce dossier." }, { status: 404 });
  if (data.ecritureId && !(await prisma.tpeJournal.findFirst({ where: { id: data.ecritureId, cabinetId: session.cabinetId, clientId: data.clientId }, select: { id: true } }))) {
    return NextResponse.json({ error: "Écriture introuvable dans ce dossier." }, { status: 404 });
  }
  // Montant de la pièce : saisi, sinon lu par l'OCR (total TTC de la facture).
  const lu = (doc.ocrData as { invoiceData?: { totalTTC?: number } } | null)?.invoiceData?.totalTTC;
  const montantPiece = data.montantPiece ?? (typeof lu === "number" && Number.isFinite(lu) ? lu : null);
  const lien = await prisma.lienPreuve.create({
    data: { cabinetId: session.cabinetId, clientId: data.clientId, compte: data.compte, ecritureId: data.ecritureId ?? null, dateEcriture: data.dateEcriture ?? null,
      libelle: data.libelle, montantEcriture: data.montantEcriture, documentId: data.documentId, montantPiece, statut: statutPreuve(data.montantEcriture, montantPiece), note: data.note ?? null, creeParId: session.id },
  });
  return NextResponse.json({ id: lien.id, statut: lien.statut, montantPiece }, { status: 201 });
}

export async function DELETE(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!objectId.safeParse(id).success) return NextResponse.json({ error: "Lien invalide." }, { status: 400 });
  const r = await prisma.lienPreuve.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Lien introuvable." }, { status: 404 });
}
