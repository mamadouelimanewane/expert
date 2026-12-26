import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { STATUTS_VISIBLES, TYPES_DEMANDE_SALARIE, type TypeDemandeSalarie } from "@/lib/payroll/espace-salarie";

// Espace salarié (sans compte) : le lien personnel donne accès aux bulletins
// validés du salarié, à ses informations et à ses demandes. Rien d'autre.

type Ctx = { params: Promise<{ token: string }> };

async function salarie(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const e = await prismaSystem.employee.findFirst({ where: { espaceToken: token, espaceActif: true } });
  return e && e.cabinetId ? e : null;
}

export async function GET(_req: Request, { params }: Ctx) {
  const { token } = await params;
  const e = await salarie(token);
  if (!e) return NextResponse.json({ error: "Lien invalide ou désactivé. Demandez un nouveau lien à votre employeur." }, { status: 404 });
  if (!e.espaceOuvertAt) await prismaSystem.employee.update({ where: { id: e.id }, data: { espaceOuvertAt: new Date() } });
  const [client, bulletins, demandes] = await Promise.all([
    prismaSystem.client.findFirst({ where: { id: e.clientId, cabinetId: e.cabinetId }, select: { companyName: true, firstName: true, lastName: true, address: true, city: true, country: true, ninea: true, rccm: true, ifu: true } }),
    prismaSystem.payslip.findMany({
      where: { cabinetId: e.cabinetId, employeeId: e.id, period: { status: { in: STATUTS_VISIBLES } } },
      include: { period: { select: { periodName: true, status: true, paidAt: true, paymentMode: true, createdAt: true } } },
      orderBy: { createdAt: "desc" }, take: 60,
    }),
    prismaSystem.demandeSalarie.findMany({ where: { cabinetId: e.cabinetId, employeeId: e.id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, type: true, message: true, du: true, au: true, statut: true, reponse: true, createdAt: true, traiteeAt: true } }),
  ]);
  return NextResponse.json({
    salarie: { prenom: e.firstName, nom: e.lastName, poste: e.position, email: e.email, telephone: e.phone, situation: e.maritalStatus, enfants: e.childrenCount, cadre: e.isCadre, sexe: e.sexe, modePaiement: e.modePaiement, banque: e.banque, mobileMoney: e.numeroMobileMoney ? `${e.numeroMobileMoney.slice(0, 3)}•••${e.numeroMobileMoney.slice(-2)}` : null },
    employeur: client,
    types: TYPES_DEMANDE_SALARIE,
    bulletins: bulletins.map((p) => ({
      id: p.id, periode: p.period.periodName, statutPaie: p.period.status, payeLe: p.period.paidAt, modePaiement: p.period.paymentMode, creeLe: p.createdAt,
      pays: p.country, baseSalary: p.baseSalary, absencesDays: p.absencesDays, overtimeHours: p.overtimeHours, bonuses: p.bonuses, transportAllowance: p.transportAllowance,
      grossSalary: p.grossSalary, taxableIncome: p.taxableIncome, employeeSocials: p.employeeSocials, taxes: p.taxes, netSalary: p.netSalary, netAPayer: p.netAPayer ?? p.netSalary, retenues: Array.isArray(p.retenues) ? (p.retenues as { libelle: string; montant: number }[]).map((r) => ({ libelle: r.libelle, montant: r.montant })) : [], employerSocials: p.employerSocials, detail: p.detail,
    })),
    demandes,
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const e = await salarie(token);
  if (!e) return NextResponse.json({ error: "Lien invalide ou désactivé." }, { status: 404 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const type = String(b?.type ?? "") as TypeDemandeSalarie;
  if (!(type in TYPES_DEMANDE_SALARIE)) return NextResponse.json({ error: "Type de demande inconnu." }, { status: 400 });
  const message = String(b?.message ?? "").trim().slice(0, 2000);
  if (message.length < 3) return NextResponse.json({ error: "Précisez votre demande." }, { status: 400 });
  const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const du = date(b?.du), au = date(b?.au);
  if (type === "CONGE" && (!du || !au || au < du)) return NextResponse.json({ error: "Indiquez les dates de début et de fin." }, { status: 400 });
  const ouvertes = await prismaSystem.demandeSalarie.count({ where: { employeeId: e.id, statut: "OUVERTE" } });
  if (ouvertes >= 10) return NextResponse.json({ error: "Vous avez déjà 10 demandes en attente." }, { status: 429 });
  const d = await prismaSystem.demandeSalarie.create({ data: { cabinetId: e.cabinetId, clientId: e.clientId, employeeId: e.id, type, message, du, au } });
  return NextResponse.json({ id: d.id }, { status: 201 });
}
