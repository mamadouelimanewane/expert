import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { TAILLE_MAX_CONSIGNES, ajouterRegle } from "@/lib/ia/consignes";

// Règles permanentes du cabinet pour les agents et le collègue IA.
// GET : les lire ; PUT { consignes } : les remplacer (associé ou administrateur) ;
// POST { regle } : en ajouter une (tout collaborateur, depuis une réponse de l'IA).

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const c = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { consignesIA: true } });
  return NextResponse.json({ consignes: c?.consignesIA ?? "", max: TAILLE_MAX_CONSIGNES });
}

export async function PUT(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (session.role !== "ADMIN" && session.role !== "EXPERT") return NextResponse.json({ error: "Réservé à l'associé ou à l'administrateur du cabinet." }, { status: 403 });
  const b = (await req.json().catch(() => null)) as { consignes?: unknown } | null;
  if (typeof b?.consignes !== "string") return NextResponse.json({ error: "Texte attendu." }, { status: 400 });
  const consignes = b.consignes.replace(/\u0000/g, "").trim();
  if (consignes.length > TAILLE_MAX_CONSIGNES) return NextResponse.json({ error: `${TAILLE_MAX_CONSIGNES} caractères au plus.` }, { status: 400 });
  await prisma.cabinet.update({ where: { id: session.cabinetId! }, data: { consignesIA: consignes || null } });
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await req.json().catch(() => null)) as { regle?: unknown } | null;
  const regle = typeof b?.regle === "string" ? b.regle.trim() : "";
  if (regle.length < 5) return NextResponse.json({ error: "Écrivez la règle à retenir." }, { status: 400 });
  const c = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { consignesIA: true } });
  const consignes = ajouterRegle(c?.consignesIA ?? null, regle);
  await prisma.cabinet.update({ where: { id: session.cabinetId! }, data: { consignesIA: consignes } });
  return NextResponse.json({ ok: true, consignes });
}
