import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { budgetContreRealise, fondsAffectes, versDevise, type LigneBudget } from "@/lib/ebnl/regles";

// Suivi d'un projet : budget contre réalisé, fonds affectés, écritures rattachées.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const projet = await prisma.projetFinance.findFirst({ where: { id } });
  if (!projet) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  const [ecritures, dons, aAffecter] = await Promise.all([
    prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId: projet.clientId, projetId: projet.id, status: { not: "REJECTED" } }, select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, debitIntitule: true, creditCompte: true, rubrique: true }, orderBy: { date: "asc" }, take: 5000 }),
    prisma.donRecu.findMany({ where: { clientId: projet.clientId, projetId: projet.id } }),
    prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, clientId: projet.clientId, projetId: null, status: { not: "REJECTED" }, debitCompte: { startsWith: "6" } }, select: { id: true, date: true, libelle: true, montant: true, debitCompte: true, debitIntitule: true }, orderBy: { date: "desc" }, take: 200 }),
  ]);
  const lignes = (projet.lignes as LigneBudget[]) ?? [];
  const suivi = budgetContreRealise(lignes, ecritures);
  const fonds = fondsAffectes(dons, suivi.total.realise, projet.tauxChange);
  return NextResponse.json({ projet, suivi, fonds, ecritures, aAffecter, enDevise: { budget: versDevise(suivi.total.budget, projet.tauxChange), realise: versDevise(suivi.total.realise, projet.tauxChange) } });
}

// Mise à jour du budget (lignes) ou du statut du projet.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { lignes?: (LigneBudget & { engage?: number })[]; statut?: string; compteTresorerie?: string | null };
  const data: Record<string, unknown> = {};
  if (Array.isArray(b.lignes)) {
    const lignes = b.lignes.filter((l) => l && typeof l.rubrique === "string" && l.rubrique.trim()).slice(0, 60).map((l) => ({ rubrique: l.rubrique.trim().slice(0, 20).toUpperCase(), libelle: String(l.libelle ?? "").slice(0, 120), montant: Math.max(0, Number(l.montant) || 0), ...(Number(l.engage) > 0 ? { engage: Number(l.engage) } : {}) }));
    if (new Set(lignes.map((l) => l.rubrique)).size !== lignes.length) return NextResponse.json({ error: "Deux rubriques portent le même code." }, { status: 400 });
    data.lignes = lignes;
  }
  if (b.statut && ["EN_COURS", "CLOTURE"].includes(b.statut)) data.statut = b.statut;
  if (b.compteTresorerie !== undefined) {
    const c = (b.compteTresorerie ?? "").trim();
    if (c && !/^5[0-8]\d{0,8}$/.test(c)) return NextResponse.json({ error: "Le compte du projet doit être un compte de trésorerie (classe 5, par exemple 5211)." }, { status: 400 });
    data.compteTresorerie = c || null;
  }
  const r = await prisma.projetFinance.updateMany({ where: { id }, data });
  if (!r.count) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
