import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { soldeAvance, type Echeance } from "@/lib/payroll/retenues";

// GET : fiche du salarié, employeur, bulletins (historique, attestations de salaire, certificat de travail), avances et retenues.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const employe = await prisma.employee.findFirst({
    where: { id, cabinetId: session.cabinetId },
    select: { id: true, firstName: true, lastName: true, position: true, baseSalary: true, isCadre: true, typeContrat: true, dateEmbauche: true, dateSortie: true, niveau: true, sexe: true, clientId: true, client: { select: { companyName: true, firstName: true, lastName: true, address: true, city: true, country: true, ninea: true, rccm: true, ifu: true } } },
  });
  if (!employe) return NextResponse.json({ error: "Salarié introuvable." }, { status: 404 });
  const [bulletins, avances, retenues] = await Promise.all([
    prisma.payslip.findMany({ where: { employeeId: id, cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" }, take: 120, select: { id: true, periodId: true, grossSalary: true, netSalary: true, netAPayer: true, taxes: true, employeeSocials: true, bonuses: true, paiementStatut: true, paiementLe: true, period: { select: { periodName: true, mois: true } } } }),
    prisma.avanceSalaire.findMany({ where: { employeeId: id, cabinetId: session.cabinetId }, orderBy: { dateOctroi: "desc" } }),
    prisma.retenueSalaire.findMany({ where: { employeeId: id, cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" } }),
  ]);
  return NextResponse.json({ employe, bulletins: bulletins.sort((a, b) => (b.period.mois ?? "").localeCompare(a.period.mois ?? "")), avances: avances.map((a) => ({ ...a, solde: soldeAvance(a.echeancier as Echeance[]) })), retenues });
}
