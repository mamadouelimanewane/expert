import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { grilleVierge, type ObjectifEval } from "@/lib/rh/dossier";
import { chargerParametres, droitsSur, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : entretiens d'évaluation (direction : tous ; encadrant : son équipe ; collaborateur : les siens une fois partagés).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const direction = estDirection(session, p);
  const users = await personnelDuCabinet(session.cabinetId);
  const equipe = Object.entries(p.responsables).filter(([, r]) => r === session.id).map(([u]) => u);
  const encadres = (await prisma.employee.findMany({ where: { cabinetId: session.cabinetId, maitreStageId: session.id, userId: { not: null } }, select: { userId: true } })).map((e) => e.userId as string);
  const geres = direction ? users.map((u) => u.id) : [...new Set([...equipe, ...encadres])];
  const evaluations = await prisma.evaluationRH.findMany({
    where: { cabinetId: session.cabinetId, OR: [{ userId: { in: geres } }, { evaluateurId: session.id }, { userId: session.id, statut: { in: ["PARTAGEE", "ACCEPTEE"] } }] },
    orderBy: { periodeFin: "desc" }, take: 1000,
    select: { id: true, userId: true, evaluateurId: true, libelle: true, periodeDebut: true, periodeFin: true, dateEntretien: true, noteGlobale: true, statut: true },
  });
  const noms = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));
  return NextResponse.json({ evaluations: evaluations.map((e) => ({ ...e, nom: noms[e.userId] ?? "", evaluateur: noms[e.evaluateurId] ?? "" })), peutCreer: geres.length > 0, personnel: users.filter((u) => geres.includes(u.id)).map((u) => ({ id: u.id, nom: noms[u.id] })), noteMax: p.noteMaxEvaluation, moi: session.id });
}

const corps = z.object({
  userIds: z.array(z.string().regex(/^[0-9a-f]{24}$/)).min(1).max(200),
  libelle: z.string().trim().min(1).max(120),
  periodeDebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), periodeFin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  evaluateurId: z.string().regex(/^[0-9a-f]{24}$/).optional(),
});

// POST : ouvre les entretiens d'une campagne (grille du cabinet ; objectifs repris de l'entretien précédent).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: r.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const p = await chargerParametres(session.cabinetId);
  const b = r.data;
  if (b.periodeFin < b.periodeDebut) return NextResponse.json({ error: "Période incohérente." }, { status: 400 });
  const evaluateur = b.evaluateurId && estDirection(session, p) ? b.evaluateurId : session.id;
  if (b.evaluateurId && !(await prisma.user.findFirst({ where: { id: evaluateur, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Évaluateur inconnu." }, { status: 400 });
  let creees = 0;
  for (const userId of b.userIds) {
    const d = await droitsSur(session, p, userId);
    if (!d.gestion) return NextResponse.json({ error: "Vous ne pouvez évaluer que les personnes que vous encadrez." }, { status: 403 });
    const precedent = await prisma.evaluationRH.findFirst({ where: { cabinetId: session.cabinetId, userId }, orderBy: { periodeFin: "desc" }, select: { objectifsSuivants: true } });
    const objectifs = ((precedent?.objectifsSuivants ?? []) as ObjectifEval[]).map((o) => ({ libelle: o.libelle, atteinte: null }));
    await prisma.evaluationRH.create({ data: { cabinetId: session.cabinetId, userId, evaluateurId: evaluateur, libelle: b.libelle, periodeDebut: new Date(`${b.periodeDebut}T00:00:00Z`), periodeFin: new Date(`${b.periodeFin}T00:00:00Z`), criteres: grilleVierge(p), objectifs, objectifsSuivants: [] } });
    creees++;
  }
  return NextResponse.json({ creees }, { status: 201 });
}
