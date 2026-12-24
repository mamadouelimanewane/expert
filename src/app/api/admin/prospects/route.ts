import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";

// Demandes d'essai, pour le suivi commercial (opérateurs de la plateforme).
export async function GET() {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  const demandes = await prismaSystem.demandeEssai.findMany({ orderBy: { createdAt: "desc" }, take: 1000, select: { id: true, name: true, email: true, cabinet: true, message: true, offer: true, createdAt: true, expiresAt: true, statut: true, notes: true, emailConfirmeLe: true, cabinetConvertiId: true, convertieLe: true, relanceeLe: true } });
  const parStatut = (s: string) => demandes.filter((d) => (d.statut ?? "NOUVELLE") === s).length;
  return NextResponse.json({ demandes, compteurs: { NOUVELLE: parStatut("NOUVELLE"), CONTACTEE: parStatut("CONTACTEE"), CONVERTIE: parStatut("CONVERTIE"), ABANDONNEE: parStatut("ABANDONNEE") } });
}
