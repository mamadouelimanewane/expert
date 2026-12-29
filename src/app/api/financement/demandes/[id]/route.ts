import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/financement/serveur";
import { enDate, schemaDemande } from "@/lib/financement/demandes-schema";

type Ctx = { params: Promise<{ id: string }> };
const maj = schemaDemande.partial().omit({ clientId: true }).extend({ noteHistorique: schemaDemande.shape.notes });

// PUT : mise à jour d'une demande ; tout changement de statut est historisé.
export async function PUT(req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const p = maj.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const avant = await prisma.demandeFinancement.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!avant) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  const { deposeeLe, decisionLe, prochaineRelance, noteHistorique, guichet: _g, ...reste } = p.data;
  const historique = Array.isArray(avant.historique) ? [...(avant.historique as object[])] : [];
  if ((reste.statut && reste.statut !== avant.statut) || noteHistorique) historique.push({ le: new Date().toISOString(), statut: reste.statut ?? avant.statut, note: noteHistorique || "Statut modifié", parId: session.id });
  const auto = reste.statut === "DEPOSEE" && !avant.deposeeLe && deposeeLe === undefined ? { deposeeLe: new Date() } : {};
  const autoDecision = (reste.statut === "ACCORDEE" || reste.statut === "REFUSEE") && !avant.decisionLe && decisionLe === undefined ? { decisionLe: new Date() } : {};
  await prisma.demandeFinancement.updateMany({ where: { id, cabinetId: session.cabinetId }, data: {
    ...reste, ...auto, ...autoDecision,
    ...(deposeeLe !== undefined ? { deposeeLe: enDate(deposeeLe) } : {}),
    ...(decisionLe !== undefined ? { decisionLe: enDate(decisionLe) } : {}),
    ...(prochaineRelance !== undefined ? { prochaineRelance: enDate(prochaineRelance) } : {}),
    historique: historique.slice(-100),
  } });
  return NextResponse.json({ demande: await prisma.demandeFinancement.findFirst({ where: { id, cabinetId: session.cabinetId } }) });
}

// DELETE : suppression d'une demande saisie par erreur.
export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const { id } = await params;
  if (!OBJECT_ID.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const r = await prisma.demandeFinancement.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
}
