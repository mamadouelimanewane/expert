import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { executerCalcul, saisiesSchema, type ResultatAjuste } from "@/lib/rh/calcul-serveur";
import { chargerParametres, dossierInterne, estDirection } from "@/lib/rh/serveur";

async function acces(id: string) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return { denied };
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return { denied: NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 }) };
  if (!/^[0-9a-f]{24}$/.test(id)) return { denied: NextResponse.json({ error: "Identifiant invalide." }, { status: 400 }) };
  const calcul = await prisma.calculRemuneration.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!calcul) return { denied: NextResponse.json({ error: "Calcul introuvable." }, { status: 404 }) };
  return { session, calcul };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces((await params).id);
  if (a.denied) return a.denied;
  const plan = await prisma.planRemuneration.findFirst({ where: { id: a.calcul.planId, cabinetId: a.session.cabinetId }, select: { id: true, nom: true, type: true, definition: true } });
  return NextResponse.json({ calcul: a.calcul, plan });
}

const corps = z.discriminatedUnion("action", [
  z.object({ action: z.literal("RECALCULER"), saisies: saisiesSchema }),
  z.object({ action: z.literal("VALIDER") }),
  z.object({ action: z.literal("ANNULER") }),
  z.object({ action: z.literal("REPORTER_PAIE") }),
]);

// PATCH : recalcul (saisies, ajustements), validation, annulation, ou report des primes dans la paie du dossier interne.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const a = await acces((await params).id);
  if (a.denied) return a.denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: `${r.error.issues[0]?.path.join(".")} : ${r.error.issues[0]?.message}` }, { status: 400 });
  const { calcul, session } = a;
  const b = r.data;
  if (b.action === "RECALCULER") {
    if (calcul.statut !== "BROUILLON") return NextResponse.json({ error: "Seul un brouillon peut être recalculé." }, { status: 400 });
    const plan = await prisma.planRemuneration.findFirst({ where: { id: calcul.planId, cabinetId: session.cabinetId } });
    if (!plan) return NextResponse.json({ error: "Régime introuvable." }, { status: 404 });
    for (const [uid, aj] of Object.entries(b.saisies.ajustements)) if (!aj.motif) return NextResponse.json({ error: `Motif d'ajustement manquant (${uid}).` }, { status: 400 });
    const res = await executerCalcul(session.cabinetId, plan, calcul.debut, calcul.fin, b.saisies);
    const maj = await prisma.calculRemuneration.update({ where: { id: calcul.id }, data: { saisies: b.saisies, resultats: res, total: res.total } });
    return NextResponse.json({ calcul: maj });
  }
  if (b.action === "VALIDER") {
    if (calcul.statut !== "BROUILLON") return NextResponse.json({ error: "Calcul déjà validé ou annulé." }, { status: 400 });
    const maj = await prisma.calculRemuneration.update({ where: { id: calcul.id }, data: { statut: "VALIDE", valideParId: session.id, valideLe: new Date() } });
    await AuditService.log({ action: "UPDATE", entity: "CALCUL_REMUNERATION", entityId: calcul.id, newValue: { statut: "VALIDE", total: calcul.total }, details: `Rémunérations validées : ${calcul.libelle}` });
    return NextResponse.json({ calcul: maj });
  }
  if (b.action === "ANNULER") {
    if (calcul.statut === "REPORTE_EN_PAIE") return NextResponse.json({ error: "Primes déjà reportées en paie : corrigez dans la paie." }, { status: 400 });
    const maj = await prisma.calculRemuneration.update({ where: { id: calcul.id }, data: { statut: "ANNULE" } });
    await AuditService.log({ action: "UPDATE", entity: "CALCUL_REMUNERATION", entityId: calcul.id, newValue: { statut: "ANNULE" }, details: `Calcul annulé : ${calcul.libelle}` });
    return NextResponse.json({ calcul: maj });
  }
  // REPORTER_PAIE : primes validées → variables « primes » des salariés du dossier interne. La paie reste à calculer et valider dans le module Paie.
  if (!["VALIDE", "REPORTE_EN_PAIE"].includes(calcul.statut)) return NextResponse.json({ error: "Validez le calcul avant de le reporter en paie." }, { status: 400 });
  const dossier = await dossierInterne(session.cabinetId, false);
  if (!dossier) return NextResponse.json({ error: "Créez d'abord le dossier interne du cabinet." }, { status: 400 });
  const res = (calcul.resultats as unknown as { resultats: ResultatAjuste[] }).resultats ?? [];
  const employes = await prisma.employee.findMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id, userId: { in: res.map((x) => x.userId) } }, select: { id: true, userId: true } });
  const variables = res.filter((x) => x.final > 0).map((x) => ({ employeeId: employes.find((e) => e.userId === x.userId)?.id, nom: x.nom, bonuses: x.final }));
  const sansFiche = variables.filter((v) => !v.employeeId).map((v) => v.nom);
  const maj = await prisma.calculRemuneration.update({ where: { id: calcul.id }, data: { statut: "REPORTE_EN_PAIE" } });
  return NextResponse.json({ calcul: maj, clientId: dossier.id, variables: variables.filter((v) => v.employeeId), sansFiche });
}
