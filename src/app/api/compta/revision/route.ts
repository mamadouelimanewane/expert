import { NextResponse } from "next/server";
import { significativite } from "@/lib/compta/cloture-avancee";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { controlesRevision } from "@/lib/compta/revision";
import { bornesExercice, chargerParametres } from "@/lib/compta/serveur";

export const maxDuration = 60;

// Contrôles de révision automatiques de l'exercice (écritures validées).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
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
  const { tauxTVA, seuils } = await chargerParametres(clientId);
  const anomalies = controlesRevision({ lignes, ecritures, brouillons, moisClos: verrous.map((v) => v.periode), moisEcoules: bornes.mois.filter((m) => m < courant), maintenant, tauxTVA, seuils });
  // Seuil de signification fixé par l'expert : chaque anomalie chiffrée est classée, les insignifiantes passent en fin de liste.
  const ordre = { SIGNIFICATIF: 0, A_EXAMINER: 1, SANS_SEUIL: 1, INSIGNIFIANT: 2 } as const;
  const classees = anomalies.map((a) => ({ ...a, significativite: a.montant != null ? significativite(a.montant, seuils.seuilSignification, seuils.seuilInsignifiant) : "SANS_SEUIL" as const }))
    .sort((a, b) => ordre[a.significativite] - ordre[b.significativite]);
  return NextResponse.json({ anomalies: classees, ecritures: ecritures.length, lignes: lignes.length, tauxTVA, seuilSignification: seuils.seuilSignification, seuilInsignifiant: seuils.seuilInsignifiant });
}
