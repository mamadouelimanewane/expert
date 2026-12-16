import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";

type Params = { params: Promise<{ id: string }> };

/**
 * État de la lecture d'une pièce, interrogé par l'écran Scan pendant que la
 * lecture IA tourne en arrière-plan : EN_COURS, TERMINEE ou ECHEC, avec le
 * résultat et les contrôles une fois terminée.
 */
export async function GET(_request: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const document = await prisma.document.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, status: true, ocrData: true } });
  if (!document) return NextResponse.json({ error: "Pièce introuvable." }, { status: 404 });
  const o = (document.ocrData && typeof document.ocrData === "object" ? document.ocrData : {}) as Record<string, unknown>;
  const lectureIA = (o.lectureIA ?? null) as { statut?: string; message?: string; modele?: string } | null;
  const statut = lectureIA?.statut ?? (document.status === "PROCESSING" ? "EN_COURS" : "TERMINEE");
  return NextResponse.json({
    statut,
    message: lectureIA?.message ?? null,
    modele: lectureIA?.modele ?? null,
    ocrResult: statut === "TERMINEE" ? o : null,
    lecture: statut === "TERMINEE" ? (o.lecture ?? null) : null,
    controles: o.controles ?? null,
  });
}
