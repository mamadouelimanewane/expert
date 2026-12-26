import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { creerEcriture } from "@/lib/compta/serveur";
import { lignesEcriturePaie } from "@/lib/rh/ecritures-paie";
import { chargerParametres, dossierInterne, estDirection } from "@/lib/rh/serveur";

// GET : périodes de paie du dossier interne, avec l'écriture proposée et l'indication d'une écriture déjà passée.
export async function GET() {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const dossier = await dossierInterne(session.cabinetId, false);
  if (!dossier) return NextResponse.json({ dossier: null, periodes: [] });
  const periodes = await prisma.payrollPeriod.findMany({ where: { cabinetId: session.cabinetId, clientId: dossier.id }, orderBy: { createdAt: "desc" }, take: 36, select: { id: true, periodName: true, status: true, createdAt: true, payslips: { select: { grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true, retenues: true } } } });
  const passees = await prisma.ecritureComptable.findMany({ where: { clientId: dossier.id, sourceModule: { in: periodes.map((x) => `PAIE:${x.id}`) } }, select: { id: true, sourceModule: true, statut: true } });
  return NextResponse.json({ dossier, comptes: p.comptesPaie, periodes: periodes.map((x) => ({ id: x.id, periodName: x.periodName, status: x.status, bulletins: x.payslips.length, proposition: lignesEcriturePaie(x.payslips, p.comptesPaie, x.periodName), ecriture: passees.find((e) => e.sourceModule === `PAIE:${x.id}`) ?? null })) });
}

const corps = z.object({ periodId: z.string().regex(/^[0-9a-f]{24}$/), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

// POST : passe l'écriture de paie en brouillon dans la comptabilité du dossier interne (à valider par l'expert).
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = await chargerParametres(session.cabinetId);
  if (!estDirection(session, p)) return NextResponse.json({ error: "Réservé à la direction du cabinet." }, { status: 403 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const dossier = await dossierInterne(session.cabinetId, false);
  if (!dossier) return NextResponse.json({ error: "Dossier interne introuvable." }, { status: 400 });
  const periode = await prisma.payrollPeriod.findFirst({ where: { id: r.data.periodId, cabinetId: session.cabinetId, clientId: dossier.id }, select: { id: true, periodName: true, status: true, payslips: { select: { grossSalary: true, netSalary: true, taxes: true, employeeSocials: true, employerSocials: true, retenues: true } } } });
  if (!periode) return NextResponse.json({ error: "Période introuvable." }, { status: 404 });
  if (periode.status === "DRAFT") return NextResponse.json({ error: "Validez la paie de la période avant de la comptabiliser." }, { status: 400 });
  if (await prisma.ecritureComptable.findFirst({ where: { clientId: dossier.id, sourceModule: `PAIE:${periode.id}` }, select: { id: true } })) return NextResponse.json({ error: "Écriture déjà passée pour cette période." }, { status: 409 });
  const { lignes } = lignesEcriturePaie(periode.payslips, p.comptesPaie, periode.periodName);
  const res = await creerEcriture({ clientId: dossier.id, cabinetId: session.cabinetId, journal: p.comptesPaie.journal, date: r.data.date, libelle: `Paie ${periode.periodName}`, lignes, userId: session.id, sourceModule: `PAIE:${periode.id}`, origine: "MODULE" });
  if (res.erreurs) return NextResponse.json({ error: res.erreurs.join(" ") }, { status: 400 });
  return NextResponse.json({ ecriture: res.ecriture }, { status: 201 });
}
