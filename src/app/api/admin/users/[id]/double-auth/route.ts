import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { journaliser } from "@/lib/securite/connexion";

// L'administrateur réinitialise la double authentification d'un collaborateur
// de son cabinet (téléphone perdu). Le collaborateur la réactive à sa prochaine connexion.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 });
  const { id } = await params;
  if (id === session.id) return NextResponse.json({ error: "Pour votre propre compte, utilisez un code de secours ou demandez à un autre administrateur." }, { status: 400 });
  const u = await prismaSystem.user.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, email: true } });
  if (!u) return NextResponse.json({ error: "Collaborateur introuvable dans votre cabinet." }, { status: 404 });
  await prismaSystem.user.update({ where: { id: u.id }, data: { totpActif: false, totpSecret: null, totpDernierPas: null, totpCodesSecours: [], totpActiveAt: null } });
  await journaliser("2FA_REINITIALISEE", u.email, { cabinetId: session.cabinetId, userId: session.id });
  return NextResponse.json({ ok: true });
}
