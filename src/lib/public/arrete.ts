import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** Refuse toute écriture budgétaire sur un exercice dont les comptes sont arrêtés. */
export async function refusSiArrete(clientId: string, exercice: number) {
  const ex = await prisma.exerciceBudgetPublic.findFirst({ where: { clientId, exercice }, select: { arreteLe: true } });
  return ex?.arreteLe ? NextResponse.json({ error: `Les comptes de l'exercice ${exercice} sont arrêtés : plus aucune opération ne peut y être enregistrée.` }, { status: 409 }) : null;
}
