import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { baseDepuisSoldes, budgetTresorerie, type Hypotheses } from "@/lib/compta/budget-tresorerie";
import { bornesExercice, chargerParametres } from "@/lib/compta/serveur";

// Budget de trésorerie sur les 12 mois de l'exercice, comparé à la trésorerie réelle de chaque mois écoulé.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { debut, mois } = await bornesExercice(clientId, exercice);
  const soldesN1 = (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, exercice: exercice - 1, validee: true }, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const ouverture = await prisma.ligneEcriture.aggregate({ where: { clientId, validee: true, compte: { startsWith: "5" }, date: { lt: debut } }, _sum: { debit: true, credit: true } });
  const params = await chargerParametres(clientId);
  const enregistre = await prisma.budgetTresorerie.findFirst({ where: { clientId, exercice } });
  const reel = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { startsWith: "5" } }, select: { date: true, debit: true, credit: true, ecritureId: true }, take: 200000 });
  const an = new Set((await prisma.ecritureComptable.findMany({ where: { clientId, exercice, origine: "A_NOUVEAUX" }, select: { id: true } })).map((e) => e.id));
  // Sans historique antérieur dans la plateforme, la trésorerie d'ouverture vient des à-nouveaux.
  const avant = (ouverture._sum.debit ?? 0) - (ouverture._sum.credit ?? 0);
  const tresoReelle: Record<string, number> = {};
  const initiale = avant || reel.filter((l) => an.has(l.ecritureId)).reduce((x, l) => x + l.debit - l.credit, 0);
  let cumul = initiale;
  const h: Hypotheses = (enregistre?.hypotheses as Hypotheses | undefined) ?? { tresorerieInitiale: Math.round(initiale), croissancePct: 0, delaiClientsJours: 30, delaiFournisseursJours: 30, tauxTVA: params.tauxTVA, investissements: [], financements: [], remboursementsMensuels: 0 };
  const base = baseDepuisSoldes(soldesN1);
  const prevision = budgetTresorerie(base, h, mois);

  const maintenant = new Date().toISOString().slice(0, 7);
  for (const m of mois) { if (m > maintenant) break; cumul += reel.filter((l) => !an.has(l.ecritureId) && l.date.toISOString().slice(0, 7) === m).reduce((s, l) => s + l.debit - l.credit, 0); tresoReelle[m] = Math.round(cumul); }
  return NextResponse.json({ base, hypotheses: h, prevision: prevision.map((p) => ({ ...p, reel: tresoReelle[p.mois] ?? null, ecart: tresoReelle[p.mois] !== undefined ? tresoReelle[p.mois] - p.solde : null })), baseDisponible: soldesN1.length > 0 });
}

const ligne = z.object({ mois: z.number().int().min(1).max(12), montant: z.number().min(0), libelle: z.string().trim().max(80) });
export async function PUT(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), hypotheses: z.object({ tresorerieInitiale: z.number(), croissancePct: z.number().min(-100).max(500), delaiClientsJours: z.number().min(0).max(365), delaiFournisseursJours: z.number().min(0).max(365), tauxTVA: z.number().min(0).max(30), investissements: z.array(ligne).max(50), financements: z.array(ligne).max(50), remboursementsMensuels: z.number().min(0) }) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, hypotheses } = p.data;
  const ex = await prisma.budgetTresorerie.findFirst({ where: { clientId, exercice } });
  if (ex) await prisma.budgetTresorerie.update({ where: { id: ex.id }, data: { hypotheses } });
  else await prisma.budgetTresorerie.create({ data: { clientId, exercice, hypotheses, cabinetId: session.cabinetId } });
  return NextResponse.json({ ok: true });
}
