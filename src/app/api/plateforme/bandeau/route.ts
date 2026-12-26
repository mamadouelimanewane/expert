import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { limitesCabinet, offreDePlan } from "@/lib/saas/abonnement";
import { annonceVisible, avisADemander } from "@/lib/plateforme/annonces";
import { etatMaintenance } from "@/lib/plateforme/maintenance";

// Bandeau de l'application : annonces de la plateforme, maintenance, demande d'avis.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ annonces: [], maintenance: null, demanderAvis: false });
  const maintenant = new Date();
  const [cabinet, annonces, dernierAvis, maintenance] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { id: true, plan: true, statut: true, trialExpiresAt: true, abonnementFin: true, maxCollaborateurs: true, createdAt: true } }),
    prismaSystem.annonce.findMany({ where: { active: true, debut: { lte: maintenant } }, orderBy: { debut: "desc" }, take: 20 }),
    prismaSystem.avisClient.findFirst({ where: { cabinetId: session.cabinetId, userId: session.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
    etatMaintenance(prismaSystem),
  ]);
  if (!cabinet) return NextResponse.json({ annonces: [], maintenance: null, demanderAvis: false });
  const l = limitesCabinet(cabinet, maintenant);
  const profil = { id: cabinet.id, essai: l.essai, offre: offreDePlan(cabinet.plan), payant: !!cabinet.abonnementFin && cabinet.abonnementFin > maintenant };
  return NextResponse.json({
    annonces: annonces.filter((a) => annonceVisible(a, profil, maintenant)).map((a) => ({ id: a.id, titre: a.titre, message: a.message, type: a.type, statutIncident: a.statutIncident, debut: a.debut })),
    maintenance: maintenance.active ? maintenance : null,
    demanderAvis: avisADemander(session.role, cabinet.createdAt, dernierAvis?.createdAt ?? null, maintenant),
  });
}

const avis = z.object({ note: z.number().int().min(0).max(10), commentaire: z.string().trim().max(2000).optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = avis.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Note de 0 à 10 attendue." }, { status: 400 });
  const recent = await prismaSystem.avisClient.findFirst({ where: { userId: session.id, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } });
  if (recent) return NextResponse.json({ ok: true, message: "Merci, votre avis est déjà enregistré." });
  await prismaSystem.avisClient.create({ data: { cabinetId: session.cabinetId, userId: session.id, note: p.data.note, commentaire: p.data.commentaire || null } });
  return NextResponse.json({ ok: true, message: "Merci pour votre avis." });
}
