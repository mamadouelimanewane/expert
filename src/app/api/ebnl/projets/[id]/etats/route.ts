import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { normaliserDateISO } from "@/lib/validation";
import type { LigneBudget } from "@/lib/ebnl/regles";
import { executionBudgetaire, reconciliationTresorerie, tableauEmploisRessources } from "@/lib/ebnl/projet-etats";

// États d'un projet de développement (SYCEBNL, chapitre 3) pour un exercice.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const u = new URL(req.url);
  const annee = Number(u.searchParams.get("annee")) || new Date().getFullYear();
  const paiementsEnInstance = Math.max(0, Number(u.searchParams.get("enInstance")) || 0);
  const projet = await prisma.projetFinance.findFirst({ where: { id } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const ecritures = (await prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId: projet.clientId, projetId: projet.id, status: { not: "REJECTED" } }, select: { date: true, debitCompte: true, creditCompte: true, montant: true, rubrique: true }, take: 20000 }))
    .map((e) => ({ ...e, date: normaliserDateISO(e.date) ?? e.date }));
  // Compte bancaire dédié : solde au début et à la fin de l'exercice, et virements vers les autres comptes de trésorerie.
  let soldeCompte: { debut: number; fin: number } | null = null, virements = 0;
  const cpt = projet.compteTresorerie?.trim();
  if (cpt) {
    const mvts = (await prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId: projet.clientId, status: { not: "REJECTED" }, OR: [{ debitCompte: { startsWith: cpt } }, { creditCompte: { startsWith: cpt } }] }, select: { date: true, debitCompte: true, creditCompte: true, montant: true }, take: 50000 }))
      .map((e) => ({ ...e, date: normaliserDateISO(e.date) ?? e.date }));
    const effet = (e: { debitCompte: string; creditCompte: string; montant: number }) => (e.debitCompte.startsWith(cpt) ? e.montant : 0) - (e.creditCompte.startsWith(cpt) ? e.montant : 0);
    const a = (e: { date: string }) => Number(e.date.slice(0, 4));
    soldeCompte = { debut: mvts.filter((e) => a(e) < annee).reduce((t, e) => t + effet(e), 0), fin: mvts.filter((e) => a(e) <= annee).reduce((t, e) => t + effet(e), 0) };
    virements = mvts.filter((e) => a(e) === annee && e.creditCompte.startsWith(cpt) && /^5[0-8]/.test(e.debitCompte) && !e.debitCompte.startsWith(cpt)).reduce((t, e) => t + e.montant, 0);
  }
  const ter = tableauEmploisRessources(ecritures, annee, soldeCompte);
  return NextResponse.json({
    projet: { id: projet.id, code: projet.code, intitule: projet.intitule, bailleur: projet.bailleur, compteTresorerie: cpt ?? null }, annee,
    emploisRessources: ter,
    execution: executionBudgetaire((projet.lignes as (LigneBudget & { engage?: number })[]) ?? [], ecritures, annee),
    reconciliation: reconciliationTresorerie(ter, virements, paiementsEnInstance),
  });
}
