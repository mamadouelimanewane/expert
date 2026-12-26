import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { apercuSalaires, genererSalaires } from "@/lib/compta/paie-compta-serveur";
import { chargerParametres, dossierInterne, estDirection } from "@/lib/rh/serveur";

// GET : périodes de paie du dossier interne et écriture proposée (même moteur que « Paie → comptabilité »).
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const dossier = await dossierInterne(session.cabinetId, false);
  if (!dossier) return NextResponse.json({ dossier: null, periodes: [] });
  const periodes = await prisma.payrollPeriod.findMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id }, orderBy: { createdAt: "desc" }, take: 36, select: { id: true, periodName: true, status: true, _count: { select: { payslips: true } } } });
  const passees = await prisma.ecritureComptable.findMany({ where: { clientId: dossier.id, sourceModule: { in: periodes.map((x) => `PAIE:${x.id}`) } }, select: { id: true, sourceModule: true, statut: true } });
  const liste = await Promise.all(periodes.map(async (x) => {
    const a = await apercuSalaires(dossier.id, x.id);
    return { id: x.id, periodName: x.periodName, status: x.status, bulletins: x._count.payslips, proposition: { lignes: a?.ecriture.lignes ?? [], totaux: a?.ecriture.totaux ?? { brut: 0 }, avertissements: a?.ecriture.avertissements ?? [] }, ecriture: passees.find((e) => e.sourceModule === `PAIE:${x.id}`) ?? null };
  }));
  return NextResponse.json({ dossier, periodes: liste });
}

const corps = z.object({ periodId: z.string().regex(/^[0-9a-f]{24}$/), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

// POST : passe l'écriture de salaires en brouillon dans la comptabilité du dossier interne.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  if (!estDirection(session, await chargerParametres(session.cabinetId))) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const dossier = await dossierInterne(session.cabinetId, false);
  if (!dossier) return NextResponse.json({ error: "Dossier interne introuvable." }, { status: 400 });
  const g = await genererSalaires(session, dossier.id, r.data.periodId, r.data.date);
  if ("erreur" in g && g.erreur) return NextResponse.json({ error: g.erreur }, { status: g.statut ?? 400 });
  return NextResponse.json({ ecriture: (g as { ecriture?: unknown }).ecriture }, { status: 201 });
}
