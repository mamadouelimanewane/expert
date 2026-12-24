import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { assurerJournaux } from "@/lib/compta/serveur";

// Journaux du dossier (créés par défaut : achats, ventes, banque, caisse, opérations diverses, à-nouveaux) et périodes verrouillées.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [journaux, verrous] = await Promise.all([assurerJournaux(clientId, session.cabinetId), prisma.periodeVerrouillee.findMany({ where: { clientId }, orderBy: { periode: "asc" } })]);
  return NextResponse.json({ journaux, verrous });
}
