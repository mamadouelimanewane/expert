import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { historiqueDepuisEcritures, suggererCompte } from "@/lib/compta/apprentissage";

// Comptes proposés pour un tiers et un libellé, appris des 3 000 dernières écritures validées du dossier.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const classe = u.searchParams.get("classe");
  const ecritures = await prisma.ecritureComptable.findMany({ where: { clientId, statut: "VALIDEE", origine: { notIn: ["A_NOUVEAUX", "CONTREPASSATION", "EXTOURNE"] } }, select: { id: true, libelle: true }, orderBy: { date: "desc" }, take: 3000 });
  const lignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: ecritures.map((e) => e.id) } }, select: { ecritureId: true, compte: true, tiersId: true } });
  return NextResponse.json({ suggestions: suggererCompte(historiqueDepuisEcritures(lignes, ecritures), { tiersId: u.searchParams.get("tiersId"), libelle: u.searchParams.get("libelle") ?? "", classe: classe === "6" || classe === "7" ? classe : undefined }) });
}
