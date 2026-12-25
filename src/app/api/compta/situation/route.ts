import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { bilanSynthetique, compteResultatSynthetique } from "@/lib/compta/situation";
import { bornesExercice } from "@/lib/compta/serveur";

// Situation intermédiaire à fin de mois : compte de résultat cumulé (N, même période N-1, budget) et bilan synthétique ; publication sur le portail.
async function calculer(clientId: string, exercice: number, periode: string) {
  const b = await bornesExercice(clientId, exercice);
  const idx = b.mois.indexOf(periode);
  if (idx < 0) return null;
  const fin = new Date(Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 1));
  const agr = async (where: object) => (await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, validee: true, ...where }, _sum: { debit: true, credit: true } })).map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 }));
  const pb = await bornesExercice(clientId, exercice - 1);
  const finN1 = new Date(Date.UTC(fin.getUTCFullYear() - 1, fin.getUTCMonth(), 1));
  const [n, n1, cumul, budgets] = await Promise.all([
    agr({ exercice, date: { gte: b.debut, lt: fin } }),
    agr({ exercice: exercice - 1, date: { gte: pb.debut, lt: finN1 } }),
    agr({ date: { lt: fin } }),
    prisma.budgetComptable.findMany({ where: { clientId, exercice, sectionId: null } }),
  ]);
  const somme = (pref: string) => Math.round(budgets.filter((x) => x.compte.startsWith(pref)).reduce((s, x) => s + x.mensuel.slice(0, idx + 1).reduce((a, v) => a + (Number(v) || 0), 0), 0));
  return {
    exercice, periode, mois: idx + 1,
    resultat: compteResultatSynthetique(n), resultatN1: n1.length ? compteResultatSynthetique(n1) : null,
    budget: budgets.length ? { chiffreAffaires: somme("70"), charges: somme("6"), resultat: somme("7") - somme("6") } : null,
    bilan: bilanSynthetique(cumul),
    brouillons: await prisma.ecritureComptable.count({ where: { clientId, exercice, statut: "BROUILLON", date: { lt: fin } } }),
  };
}

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId"), periode = u.searchParams.get("periode") ?? "", exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !/^\d{4}-\d{2}$/.test(periode) || !exercice) return NextResponse.json({ error: "clientId, exercice et periode (AAAA-MM) requis." }, { status: 400 });
  const s = await calculer(clientId, exercice, periode);
  if (!s) return NextResponse.json({ error: "Ce mois n'appartient pas à l'exercice." }, { status: 400 });
  const publiees = await prisma.situationPubliee.findMany({ where: { clientId }, select: { id: true, periode: true, createdAt: true, publieePar: true }, orderBy: { createdAt: "desc" }, take: 24 });
  return NextResponse.json({ situation: s, publiees });
}

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ clientId: zId, exercice: z.number().int(), periode: z.string().regex(/^\d{4}-\d{2}$/), commentaire: z.string().trim().max(2000).optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const s = await calculer(p.data.clientId, p.data.exercice, p.data.periode);
  if (!s) return NextResponse.json({ error: "Ce mois n'appartient pas à l'exercice." }, { status: 400 });
  if (s.brouillons) return NextResponse.json({ error: `${s.brouillons} écriture(s) en brouillon sur la période : validez-les avant de publier la situation.` }, { status: 409 });
  const x = await prisma.situationPubliee.create({ data: { cabinetId: session.cabinetId, clientId: p.data.clientId, exercice: p.data.exercice, periode: p.data.periode, donnees: s, commentaire: p.data.commentaire ?? null, publieePar: session.email ?? null } });
  return NextResponse.json({ publiee: { id: x.id } }, { status: 201 });
}
