import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// Journal des connexions du cabinet et état de la double authentification (administrateurs).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 });
  const depuis = new Date(Date.now() - 30 * 86_400_000);
  const [evenements, comptes] = await Promise.all([
    prismaSystem.evenementSecurite.findMany({ where: { cabinetId: session.cabinetId, createdAt: { gte: depuis } }, orderBy: { createdAt: "desc" }, take: 300 }),
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true }, select: { id: true, firstName: true, lastName: true, role: true, totpActif: true, lastLoginAt: true } }),
  ]);
  const compte = (t: string) => evenements.filter((e) => e.type === t).length;
  return NextResponse.json({
    resume: { connexions: compte("CONNEXION"), echecs: compte("ECHEC") + compte("2FA_ECHEC"), verrouillages: compte("VERROU"), codesSecours: compte("CODE_SECOURS") },
    evenements: evenements.map((e) => ({ id: e.id, type: e.type, adresse: e.adresse, ip: e.ip, createdAt: e.createdAt })),
    comptes: comptes.map((c) => ({ id: c.id, nom: `${c.firstName} ${c.lastName}`, role: c.role, doubleAuth: c.totpActif, derniereConnexion: c.lastLoginAt })),
  });
}
