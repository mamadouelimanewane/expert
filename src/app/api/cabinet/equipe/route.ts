import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { journaliser } from "@/lib/securite/connexion";

// Gestion de l'équipe par l'administrateur : vue d'ensemble, fermeture des
// sessions d'un compte, transfert du portefeuille de missions lors d'un départ.
const ID = z.string().regex(/^[a-f0-9]{24}$/i);
const EN_COURS = ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] as const;

export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [users, missions, evts] = await Promise.all([
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, role: { not: "CLIENT" } }, orderBy: [{ isActive: "desc" }, { lastName: "asc" }], select: { id: true, firstName: true, lastName: true, email: true, role: true, isActive: true, totpActif: true, lastLoginAt: true, createdAt: true, motDePasseChangeLe: true } }),
    prismaSystem.mission.groupBy({ by: ["assignedToId"], where: { cabinetId: session.cabinetId, status: { in: [...EN_COURS] } }, _count: { _all: true } }),
    prismaSystem.evenementSecurite.groupBy({ by: ["userId"], where: { cabinetId: session.cabinetId, type: { in: ["ECHEC", "2FA_ECHEC", "VERROU"] }, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, _count: { _all: true } }),
  ]);
  return NextResponse.json({ equipe: users.map((u) => ({ ...u, missionsEnCours: missions.find((m) => m.assignedToId === u.id)?._count._all ?? 0, echecs30j: evts.find((e) => e.userId === u.id)?._count._all ?? 0 })) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deconnecter"), userId: ID }),
  z.object({ action: z.literal("transferer"), de: ID, vers: ID }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  { const demo = refusDemonstration(session); if (demo) return demo; }
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const cabinetId = session.cabinetId;
  if (p.data.action === "deconnecter") {
    const u = await prismaSystem.user.findFirst({ where: { id: p.data.userId, cabinetId }, select: { id: true, email: true } });
    if (!u) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
    await prismaSystem.user.update({ where: { id: u.id }, data: { sessionsRevoqueesLe: new Date() } });
    await journaliser("DECONNEXION_FORCEE", u.email, { cabinetId, userId: session.id });
    return NextResponse.json({ ok: true, message: u.id === session.id ? "Vos sessions sont fermées : reconnectez-vous." : "Sessions du compte fermées : il devra se reconnecter." });
  }
  const { de, vers } = p.data;
  if (de === vers) return NextResponse.json({ error: "Choisissez deux personnes différentes." }, { status: 400 });
  const [a, b] = await Promise.all([
    prismaSystem.user.findFirst({ where: { id: de, cabinetId }, select: { id: true, firstName: true, lastName: true } }),
    prismaSystem.user.findFirst({ where: { id: vers, cabinetId, isActive: true, role: { not: "CLIENT" } }, select: { id: true, firstName: true, lastName: true } }),
  ]);
  if (!a || !b) return NextResponse.json({ error: "Le destinataire doit être un collaborateur actif du cabinet." }, { status: 400 });
  const r = await prismaSystem.mission.updateMany({ where: { cabinetId, assignedToId: de, status: { in: [...EN_COURS] } }, data: { assignedToId: vers } });
  await prismaSystem.auditLog.create({ data: { cabinetId, userId: session.id, action: "EQUIPE_TRANSFERT", entity: "Mission", details: `${r.count} mission(s) en cours transférée(s) de ${a.firstName} ${a.lastName} à ${b.firstName} ${b.lastName}` } }).catch(() => undefined);
  return NextResponse.json({ ok: true, message: `${r.count} mission(s) en cours transférée(s) à ${b.firstName} ${b.lastName}.` });
}
