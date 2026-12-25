import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { assurerJournaux, bornesExercice } from "@/lib/compta/serveur";

// Journaux du dossier (créés par défaut : achats, ventes, banque, caisse, opérations diverses, à-nouveaux) et périodes verrouillées.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const exercice = Number(new URL(req.url).searchParams.get("exercice")) || new Date().getFullYear();
  const [journaux, verrous, bornes, exercices] = await Promise.all([assurerJournaux(clientId, session.cabinetId), prisma.periodeVerrouillee.findMany({ where: { clientId }, orderBy: { periode: "asc" } }), bornesExercice(clientId, exercice), prisma.exerciceComptable.findMany({ where: { clientId }, orderBy: { debut: "asc" } })]);
  return NextResponse.json({ journaux, verrous, bornes, exercices });
}
