import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { nouveauCodeParrainage } from "@/lib/commercial/pilotage";

// Parrainage côté cabinet (administrateur) : code personnel, lien à partager, suivi des filleuls.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (session.role !== "ADMIN" || !session.cabinetId) return NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 });
  let c = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { codeParrainage: true } });
  if (!c?.codeParrainage) {
    let code = nouveauCodeParrainage();
    for (let i = 0; i < 5 && (await prismaSystem.cabinet.findFirst({ where: { codeParrainage: code }, select: { id: true } })); i++) code = nouveauCodeParrainage();
    c = await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { codeParrainage: code }, select: { codeParrainage: true } });
  }
  const filleuls = await prismaSystem.parrainage.findMany({ where: { parrainId: session.cabinetId }, orderBy: { createdAt: "desc" }, select: { statut: true, createdAt: true, acquisLe: true, recompenseLe: true } });
  const base = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://expert-pi.vercel.app";
  return NextResponse.json({ code: c.codeParrainage, lien: `${base}/abonnement?parrain=${c.codeParrainage}`, filleuls });
}
