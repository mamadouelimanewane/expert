import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { etatsSycebnl } from "@/lib/compta/ebnl-journal";
import { chargerParametres } from "@/lib/compta/serveur";

// États financiers SYCEBNL d'une ONG, association ou fondation depuis le journal (écritures validées) ;
// registre des dons et projets financés du dossier en appui.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const params = await chargerParametres(clientId);
  const [ecritures, lignes, dons, projets] = await Promise.all([
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, date: true, libelle: true, origine: true }, take: 200000 }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { ecritureId: true, compte: true, debit: true, credit: true }, take: 400000 }),
    prisma.donRecu.aggregate({ where: { clientId, date: { gte: new Date(Date.UTC(exercice, 0, 1)), lt: new Date(Date.UTC(exercice + 1, 0, 1)) } }, _sum: { montant: true }, _count: { _all: true } }),
    prisma.projetFinance.count({ where: { clientId } }),
  ]);
  if (!lignes.length) return NextResponse.json({ structure: params.structure, vide: true });
  const etats = etatsSycebnl(lignes, ecritures, exercice);
  const donsComptabilises = Math.round(-lignes.filter((l) => /^704/.test(l.compte)).reduce((s, l) => s + l.debit - l.credit, 0));
  return NextResponse.json({ structure: params.structure, ...etats, registreDons: { nombre: dons._count._all, total: Math.round(dons._sum.montant ?? 0), comptabilises: donsComptabilises }, projets });
}
