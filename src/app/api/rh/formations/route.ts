import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { bilanFormation } from "@/lib/rh/dossier";
import { formationSchema } from "@/lib/rh/formation-schema";
import { chargerParametres, droitsSur, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : plan de formation de l'année (direction : tout le cabinet ; sinon ses propres formations).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  const direction = estDirection(session, p);
  const annee = Number(new URL(req.url).searchParams.get("annee")) || new Date().getUTCFullYear();
  const debut = new Date(Date.UTC(annee, 0, 1)), fin = new Date(Date.UTC(annee, 11, 31, 23, 59));
  const users = await personnelDuCabinet(session.cabinetId);
  const visibles = direction ? users : users.filter((u) => u.id === session.id);
  const formations = await prisma.formationRH.findMany({ where: { cabinetId: session.cabinetId, userId: { in: visibles.map((u) => u.id) }, OR: [{ debut: { gte: debut, lte: fin } }, { fin: { gte: debut, lte: fin } }, { debut: null, createdAt: { gte: debut, lte: fin } }] }, orderBy: [{ debut: "asc" }] });
  const noms = Object.fromEntries(users.map((u) => [u.id, u.name || u.email]));
  const parPersonne = visibles.map((u) => ({ userId: u.id, nom: noms[u.id], ...bilanFormation(p, formations.filter((f) => f.userId === u.id), annee) }));
  return NextResponse.json({ direction, annee, formations: formations.map((f) => ({ ...f, nom: noms[f.userId] ?? "" })), parPersonne, objectif: p.heuresFormationAnnuelles, competences: p.referentielCompetences, personnel: visibles.map((u) => ({ id: u.id, nom: noms[u.id] })), moi: session.id });
}

const enDate = (s: string | null | undefined) => (s ? new Date(`${s}T00:00:00Z`) : null);

// POST : inscrit une ou plusieurs personnes à une formation (direction) ; un collaborateur peut demander une formation pour lui-même.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const r = formationSchema.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const p = await chargerParametres(session.cabinetId);
  const b = r.data;
  for (const u of b.userIds) {
    const d = await droitsSur(session, p, u);
    if (!d.existe) return NextResponse.json({ error: "Collaborateur introuvable." }, { status: 404 });
    if (!d.gestion && !(d.soiMeme && b.statut === "DEMANDEE")) return NextResponse.json({ error: "Vous pouvez seulement demander une formation pour vous-même." }, { status: 403 });
  }
  const { userIds, ...champs } = b;
  await prisma.formationRH.createMany({ data: userIds.map((userId) => ({ cabinetId: session.cabinetId, userId, ...champs, organisme: champs.organisme ?? null, categorie: champs.categorie ?? null, notes: champs.notes ?? null, debut: enDate(champs.debut), fin: enDate(champs.fin) })) });
  return NextResponse.json({ creees: userIds.length }, { status: 201 });
}
