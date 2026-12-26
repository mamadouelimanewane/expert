import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { formationSchema } from "@/lib/rh/formation-schema";
import { chargerParametres, droitsSur } from "@/lib/rh/serveur";

const maj = formationSchema.omit({ userIds: true }).partial();
const enDate = (s: string | null | undefined) => (s === undefined ? undefined : s ? new Date(`${s}T00:00:00Z`) : null);

// PATCH : mise à jour d'une formation (direction ou encadrant ; l'intéressé peut seulement annuler sa demande).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const f = await prisma.formationRH.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!f) return NextResponse.json({ error: "Formation introuvable." }, { status: 404 });
  const r = maj.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const d = await droitsSur(session, await chargerParametres(session.cabinetId), f.userId);
  const annulationPropre = d.soiMeme && f.statut === "DEMANDEE" && r.data.statut === "ANNULEE" && Object.keys(r.data).length === 1;
  if (!d.gestion && !annulationPropre) return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  const { debut, fin, ...reste } = r.data;
  const out = await prisma.formationRH.update({ where: { id }, data: { ...reste, debut: enDate(debut), fin: enDate(fin) } });
  return NextResponse.json({ formation: out });
}
