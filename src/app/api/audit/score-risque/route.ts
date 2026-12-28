import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { normaliserDateISO } from "@/lib/validation";
import { carteChaleur, lireCsvEcritures, scorerEcritures, testBenford, type EcritureAuditee } from "@/lib/audit/score-ecritures";

export const maxDuration = 60;

// POST { clientId, exercice: "AAAA", finExercice?: "AAAA-MM-JJ", seuil?, csv? }
// Sans csv : toutes les écritures du dossier pour l'exercice ; avec csv : l'export fourni (FEC ou simplifié).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const body = await req.json().catch(() => null) as { clientId?: string; exercice?: string; finExercice?: string; seuil?: number; csv?: string } | null;
  const exercice = body?.exercice ?? "";
  if (!session.cabinetId || !/^\d{4}$/.test(exercice)) return NextResponse.json({ error: "exercice (AAAA) requis." }, { status: 400 });
  const finExercice = body?.finExercice && /^\d{4}-\d{2}-\d{2}$/.test(body.finExercice) ? body.finExercice : `${exercice}-12-31`;

  let ecritures: EcritureAuditee[] = [];
  let source = "journal";
  if (typeof body?.csv === "string" && body.csv.length) {
    if (body.csv.length > 15_000_000) return NextResponse.json({ error: "Fichier trop volumineux (15 Mo max)." }, { status: 413 });
    ecritures = lireCsvEcritures(body.csv);
    source = "fichier";
    if (!ecritures.length) return NextResponse.json({ error: "Aucune écriture lue : colonnes attendues (FEC : EcritureNum, EcritureDate, CompteNum, EcritureLib, Debit, Credit) ou (Date, Libelle, CompteDebit, CompteCredit, Montant)." }, { status: 400 });
  } else {
    const clientId = body?.clientId ?? "";
    if (!isObjectId(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
    const brutes = await prismaSystem.tpeJournal.findMany({
      where: { cabinetId: session.cabinetId, clientId, status: { not: "REJECTED" } },
      select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, creditCompte: true, source: true, createdAt: true },
      take: 100_000,
    });
    for (const b of brutes) {
      const d = normaliserDateISO(b.date);
      if (d && d.startsWith(exercice)) ecritures.push({ id: b.id, date: d, libelle: b.libelle, montant: b.montant, debitCompte: b.debitCompte, creditCompte: b.creditCompte, source: b.source, saisieLe: b.createdAt.toISOString() });
    }
  }

  const scorees = scorerEcritures(ecritures, { finExercice, seuil: Number(body?.seuil) || 0 });
  const aRisque = scorees.filter((e) => e.score >= 40);
  return NextResponse.json({
    source,
    total: scorees.length,
    montantTotal: Math.round(scorees.reduce((s, e) => s + e.montant, 0)),
    aRisque: aRisque.length,
    montantARisque: Math.round(aRisque.reduce((s, e) => s + e.montant, 0)),
    carte: carteChaleur(scorees),
    benford: testBenford(ecritures.map((e) => e.montant)),
    ecritures: scorees.slice(0, 300),
  });
}
