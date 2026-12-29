import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { soumisCertification } from "@/lib/fiscalite/alertes-loi-finances";
import { avancementVisa, SOURCES_VISA, type EtatControle, type PointVisa } from "@/lib/fiscalite/visa-ci";
import { clientDuCabinet, profilsDuCabinet } from "@/lib/financement/serveur";

// GET : missions de visa du cabinet et dossiers ivoiriens qui en relèvent a priori (pas de commissaire aux comptes).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const [profils, missions] = await Promise.all([
    profilsDuCabinet(session.cabinetId),
    prisma.missionVisa.findMany({ where: { cabinetId: session.cabinetId }, orderBy: [{ exercice: "desc" }, { updatedAt: "desc" }], take: 1000 }),
  ]);
  const noms = new Map(profils.map((p) => [p.id, p.nom]));
  const concernes = profils.filter((p) => p.pays === "CI" && p.type !== "PARTICULIER" && (p.referentiel ?? "").toUpperCase() !== "SYCEBNL" && !soumisCertification(p)).map((p) => ({ id: p.id, nom: p.nom, formeJuridique: p.formeJuridique ?? null, regime: p.fiscalRegime ?? null }));
  return NextResponse.json({
    sources: SOURCES_VISA,
    concernes,
    missions: missions.map((m) => ({ id: m.id, clientId: m.clientId, client: noms.get(m.clientId) ?? "Client", exercice: m.exercice, statut: m.statut, viseLe: m.viseLe, ...avancementVisa(m.controles as Record<string, { etat: EtatControle }>, m.points as PointVisa[]) })),
  });
}

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/i), exercice: z.number().int().min(2000).max(2100) });

// POST : ouvre la mission de visa d'un exercice (une seule par dossier et par exercice).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const client = await clientDuCabinet(session.cabinetId, p.data.clientId);
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const existe = await prisma.missionVisa.findFirst({ where: { cabinetId: session.cabinetId, clientId: client.id, exercice: p.data.exercice }, select: { id: true } });
  if (existe) return NextResponse.json({ mission: existe, existante: true });
  const m = await prisma.missionVisa.create({ data: { cabinetId: session.cabinetId, clientId: client.id, exercice: p.data.exercice, controles: {}, points: [], creeParId: session.id } });
  return NextResponse.json({ mission: m }, { status: 201 });
}
