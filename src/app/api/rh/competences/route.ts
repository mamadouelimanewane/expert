import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { chargerParametres, estDirection, personnelDuCabinet } from "@/lib/rh/serveur";

// GET : matrice des compétences de l'équipe (direction) : niveau actuel et visé par collaborateur et par compétence.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const [users, dossiers] = await Promise.all([personnelDuCabinet(session.cabinetId), prisma.dossierCollaborateur.findMany({ where: { cabinetId: session.cabinetId }, select: { userId: true, competences: true, cibles: true } })]);
  const lignes = users.map((u) => { const d = dossiers.find((x) => x.userId === u.id); return { userId: u.id, nom: u.name || u.email, competences: (d?.competences ?? {}) as Record<string, number>, cibles: (d?.cibles ?? {}) as Record<string, number> }; });
  // Couverture : nombre de personnes au moins « autonomes » (niveau 2) par compétence, pour repérer les dépendances à une seule personne.
  const couverture = Object.fromEntries(p.referentielCompetences.map((c) => [c.code, lignes.filter((l) => (l.competences[c.code] ?? 0) >= Math.min(2, p.echelleCompetences.length - 1)).length]));
  return NextResponse.json({ referentiel: p.referentielCompetences, echelle: p.echelleCompetences, lignes, couverture });
}
