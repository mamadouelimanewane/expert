import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { categorieDocument, CATEGORIES, finConservation, SOURCE_CONSERVATION, type Categorie } from "@/lib/secretariat/conservation";
import { erreurZod } from "@/lib/cac/serveur";

const CLES = Object.keys(CATEGORIES) as Categorie[];

async function durees(cabinetId: string) {
  const p = await prisma.politiqueConservation.findFirst({ where: { cabinetId } });
  const d = (p?.durees && typeof p.durees === "object" ? p.durees : {}) as Partial<Record<Categorie, number>>;
  return Object.fromEntries(CLES.map((c) => [c, typeof d[c] === "number" ? d[c]! : CATEGORIES[c].annees])) as Record<Categorie, number>;
}

// GET : politique de conservation, répartition des documents par catégorie et documents arrivés en fin de
// conservation (à revoir avant toute destruction : rien n'est supprimé automatiquement).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const d = await durees(session.cabinetId);
  const docs = await prisma.document.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, type: true, originalName: true, createdAt: true, clientId: true }, orderBy: { createdAt: "asc" }, take: 20000 });
  const maintenant = new Date();
  const stats = new Map<Categorie, { nombre: number; echus: number; plusAncien: Date | null }>(CLES.map((c) => [c, { nombre: 0, echus: 0, plusAncien: null }]));
  const echus: { id: string; nom: string; categorie: Categorie; date: Date; fin: Date }[] = [];
  for (const doc of docs) {
    const c = categorieDocument(doc.type, doc.originalName);
    const s = stats.get(c)!;
    s.nombre++; if (!s.plusAncien) s.plusAncien = doc.createdAt;
    const fin = finConservation(doc.createdAt, d[c]);
    if (fin < maintenant) { s.echus++; if (echus.length < 200) echus.push({ id: doc.id, nom: doc.originalName, categorie: c, date: doc.createdAt, fin }); }
  }
  return NextResponse.json({
    source: SOURCE_CONSERVATION, total: docs.length, tronque: docs.length >= 20000,
    categories: CLES.map((c) => ({ cle: c, ...CATEGORIES[c], anneesCabinet: d[c], ...stats.get(c)! })), echus,
  });
}

// PUT : durées propres au cabinet (en années). La règle comptable de dix ans ne peut pas être réduite ici.
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = z.record(z.enum(CLES as [Categorie, ...Categorie[]]), z.number().int().min(1).max(100)).safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if ((p.data.COMPTABLE ?? 10) < 10) return NextResponse.json({ error: "Les livres et pièces comptables se conservent au moins dix ans." }, { status: 400 });
  const actuel = await durees(session.cabinetId);
  const nouvelles = { ...actuel, ...p.data };
  const ex = await prisma.politiqueConservation.findFirst({ where: { cabinetId: session.cabinetId }, select: { id: true } });
  if (ex) await prisma.politiqueConservation.updateMany({ where: { id: ex.id, cabinetId: session.cabinetId }, data: { durees: nouvelles } });
  else await prisma.politiqueConservation.create({ data: { cabinetId: session.cabinetId, durees: nouvelles } });
  return NextResponse.json({ ok: true, durees: nouvelles });
}
