import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";

// Un dossier d'audit signé par l'associé est verrouillé (ISA 230 : assemblage du dossier final).
// Toute modification passe par un déverrouillage motivé et tracé.

export async function dossierVerrouille(cabinetId: string | null | undefined, missionId: string): Promise<boolean> {
  if (!cabinetId) return false;
  const p = await prismaSystem.auditPlanification.findFirst({ where: { cabinetId, missionId }, select: { verrouilleLe: true } });
  return Boolean(p?.verrouilleLe);
}

export async function refusSiVerrouille(cabinetId: string | null | undefined, missionId: string): Promise<NextResponse | null> {
  return (await dossierVerrouille(cabinetId, missionId))
    ? NextResponse.json({ error: "Dossier signé et verrouillé : un associé doit le déverrouiller, avec motif, avant toute modification." }, { status: 423 })
    : null;
}
