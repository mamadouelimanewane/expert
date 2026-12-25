import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { budgetVsRealise, mensualiser } from "@/lib/compta/analytique";
import { bornesExercice } from "@/lib/compta/serveur";

// Budgets d'un dossier et suivi budget / réalisé jusqu'au mois choisi.
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice"));
  if (!clientId || !OBJECT_ID.test(clientId) || !exercice) return NextResponse.json({ error: "clientId et exercice requis." }, { status: 400 });
  const { mois } = await bornesExercice(clientId, exercice);
  const maintenant = new Date().toISOString().slice(0, 7);
  const jusqua = Math.min(11, Number(u.searchParams.get("mois") ?? (mois.includes(maintenant) ? mois.indexOf(maintenant) : 11)));
  const [budgets, lignes] = await Promise.all([
    prisma.budgetComptable.findMany({ where: { clientId, exercice }, orderBy: { compte: "asc" } }),
    prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "6", lt: "8" } }, select: { compte: true, debit: true, credit: true, date: true, ventilation: true }, take: 200000 }),
  ]);
  return NextResponse.json({ mois, jusqua, suivi: budgetVsRealise(budgets, lignes, mois, jusqua) });
}

const schema = z.object({ clientId: zId, exercice: z.number().int(), compte: z.string().regex(/^[67]\d{0,7}$/), sectionId: z.string().regex(/^[a-f0-9]{24}$/i).nullable().optional(), annuel: z.number().min(0).optional(), mensuel: z.array(z.number().min(0)).length(12).optional() }).refine((v) => v.annuel !== undefined || v.mensuel, { message: "Montant annuel ou 12 montants mensuels requis." });

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, exercice, compte, sectionId, annuel, mensuel } = p.data;
  const valeurs = mensuel ?? mensualiser(annuel!);
  const existant = await prisma.budgetComptable.findFirst({ where: { clientId, exercice, compte, sectionId: sectionId ?? null } });
  const b = existant ? await prisma.budgetComptable.update({ where: { id: existant.id }, data: { mensuel: valeurs } }) : await prisma.budgetComptable.create({ data: { cabinetId: session.cabinetId, clientId, exercice, compte, sectionId: sectionId ?? null, mensuel: valeurs } });
  return NextResponse.json({ budget: b }, { status: existant ? 200 : 201 });
}

export async function DELETE(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id requis." }, { status: 400 });
  await prisma.budgetComptable.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
