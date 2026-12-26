import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { stockerPiece } from "@/lib/stockage-pieces";
import { chargerParametres, droitsSur } from "@/lib/rh/serveur";

const TAILLE_MAX = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/msword"];
const jour = (v: FormDataEntryValue | null) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : null);

// POST : dépôt d'un document au dossier d'un collaborateur (direction, encadrant, ou l'intéressé pour ses propres pièces).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Formulaire invalide." }, { status: 400 });
  const userId = String(form.get("userId") ?? "");
  const fichier = form.get("file");
  if (!/^[0-9a-f]{24}$/.test(userId) || !(fichier instanceof File)) return NextResponse.json({ error: "Collaborateur et fichier requis." }, { status: 400 });
  if (!fichier.size || fichier.size > TAILLE_MAX) return NextResponse.json({ error: "Fichier vide ou supérieur à 10 Mo." }, { status: 400 });
  if (!TYPES.includes(fichier.type)) return NextResponse.json({ error: "Formats acceptés : PDF, image, Word, Excel." }, { status: 400 });
  const p = await chargerParametres(session.cabinetId);
  const d = await droitsSur(session, p, userId);
  if (!d.gestion && !d.soiMeme) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const categorie = String(form.get("categorie") ?? "Autre").slice(0, 60);
  const titre = String(form.get("titre") ?? "").trim().slice(0, 150) || fichier.name;
  const stockage = await stockerPiece(Buffer.from(await fichier.arrayBuffer()), fichier.name, fichier.type, { cabinetId: session.cabinetId, rh: true, userId });
  const doc = await prisma.documentRH.create({ data: { cabinetId: session.cabinetId, userId, categorie, titre, storageKey: stockage.cle, nomFichier: fichier.name, mimeType: fichier.type, taille: fichier.size, dateDocument: jour(form.get("dateDocument")), dateExpiration: jour(form.get("dateExpiration")), visibleCollaborateur: d.direction ? form.get("visibleCollaborateur") !== "false" : true, deposeParId: session.id } });
  await AuditService.log({ action: "CREATE", entity: "DOCUMENT_RH", entityId: doc.id, newValue: { userId, categorie, titre }, details: "Document ajouté au dossier du collaborateur" });
  return NextResponse.json({ document: { id: doc.id } }, { status: 201 });
}
