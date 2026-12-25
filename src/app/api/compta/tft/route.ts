import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { LIBELLES_TFT, tableauFluxTresorerie } from "@/lib/compta/tft";

// Tableau des flux de trésorerie de l'exercice (écritures validées), avec N-1 si disponible.
async function calculer(clientId: string, exercice: number) {
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 });
  if (!lignes.length) return null;
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  return tableauFluxTresorerie(lignes.filter((l) => an.has(l.ecritureId)), lignes.filter((l) => !an.has(l.ecritureId)));
}

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const [n, n1] = await Promise.all([calculer(clientId, exercice), calculer(clientId, exercice - 1)]);
  if (!n) return NextResponse.json({ error: "Aucune écriture validée sur l'exercice." }, { status: 404 });
  return NextResponse.json({ tft: n, tftN1: n1, libelles: LIBELLES_TFT });
}
