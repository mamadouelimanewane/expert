import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { controlesRevision } from "@/lib/compta/revision";
import { bornesExercice } from "@/lib/compta/serveur";

export const maxDuration = 60;

// Contrôles de révision automatiques de l'exercice (écritures validées).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { country: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const [lignes, ecritures, brouillons, verrous, bornes] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true }, select: { id: true, ecritureId: true, compte: true, debit: true, credit: true, date: true, tiersId: true, lettrage: true, libelle: true }, take: 300000 }),
    prisma.ecritureComptable.findMany({ where: { clientId, exercice, statut: "VALIDEE" }, select: { id: true, journal: true, numero: true, date: true, piece: true, libelle: true, origine: true }, take: 100000 }),
    prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON" } }),
    prisma.periodeVerrouillee.findMany({ where: { clientId }, select: { periode: true } }),
    bornesExercice(clientId, exercice),
  ]);
  const maintenant = new Date(), courant = maintenant.toISOString().slice(0, 7);
  const tauxTVA = ({ SN: 18, CI: 18, BJ: 18, BF: 18, ML: 18, TG: 18, NE: 19, CM: 19.25 } as Record<string, number>)[client.country] ?? 18;
  const anomalies = controlesRevision({ lignes, ecritures, brouillons, moisClos: verrous.map((v) => v.periode), moisEcoules: bornes.mois.filter((m) => m < courant), maintenant, tauxTVA });
  return NextResponse.json({ anomalies, ecritures: ecritures.length, lignes: lignes.length, tauxTVA });
}
