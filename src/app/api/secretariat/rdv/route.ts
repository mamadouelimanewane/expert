import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { creneauxDuCabinet, reglageRdv } from "@/lib/secretariat/rdv-serveur";
import { membresCabinet } from "@/lib/secretariat/serveur";
import { erreurZod, nomsClients } from "@/lib/cac/serveur";

// GET : réglages de la prise de rendez-vous en ligne, prochains créneaux et réunions à venir ou récentes.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const reglage = await reglageRdv(session.cabinetId);
  const depuis = new Date(Date.now() - 30 * 86_400_000);
  const [membres, creneaux, reunions] = await Promise.all([
    membresCabinet(session.cabinetId),
    creneauxDuCabinet(session.cabinetId, reglage),
    prisma.meeting.findMany({ where: { cabinetId: session.cabinetId, startTime: { gte: depuis } }, orderBy: { startTime: "asc" }, take: 200, select: { id: true, title: true, startTime: true, endTime: true, status: true, type: true, location: true, clientId: true, origine: true, objetRdv: true, compteRendu: true, notes: true } }),
  ]);
  const noms = await nomsClients(session.cabinetId, reunions.map((r) => r.clientId).filter((x): x is string => Boolean(x)));
  return NextResponse.json({ reglage, membres, creneaux: creneaux.slice(0, 12), reunions: reunions.map((r) => ({ ...r, client: r.clientId ? noms.get(r.clientId) ?? null : null, aCompteRendu: Boolean(r.compteRendu) })) });
}

const heure = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const corps = z.object({
  actif: z.boolean(), organisateurId: z.string().regex(/^[0-9a-f]{24}$/i).nullable(),
  dureeMinutes: z.number().int().min(15).max(240), delaiMinHeures: z.number().int().min(0).max(240), horizonJours: z.number().int().min(1).max(90),
  plages: z.array(z.object({ jour: z.number().int().min(0).max(6), debut: heure, fin: heure })).max(30).refine((l) => l.every((p) => p.debut < p.fin), "Chaque plage doit finir après son début."),
  objets: z.array(z.object({ cle: z.string().trim().min(1).max(30), libelle: z.string().trim().min(1).max(120), documents: z.array(z.string().trim().min(1).max(160)).max(15) })).max(20),
  lieu: z.string().trim().max(300),
});

// PUT : enregistre les réglages. L'organisateur doit être un membre actif du cabinet.
export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if (p.data.actif && !p.data.organisateurId) return NextResponse.json({ error: "Choisissez la personne qui reçoit les rendez-vous." }, { status: 400 });
  if (p.data.organisateurId && !(await membresCabinet(session.cabinetId)).some((m) => m.id === p.data.organisateurId)) return NextResponse.json({ error: "Organisateur inconnu." }, { status: 400 });
  const existant = await prisma.reglageRendezVous.findFirst({ where: { cabinetId: session.cabinetId }, select: { id: true } });
  if (existant) await prisma.reglageRendezVous.updateMany({ where: { id: existant.id, cabinetId: session.cabinetId }, data: p.data });
  else await prisma.reglageRendezVous.create({ data: { ...p.data, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
