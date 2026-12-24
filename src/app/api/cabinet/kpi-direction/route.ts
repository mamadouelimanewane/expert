import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import { requireStaff as requireStaffSession } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";
import { kpisReels } from "@/lib/cabinet/kpi-reels";
import {
  genererRapportDirection,
  type KPICabinet,
} from "@/lib/ohada/kpi-direction-cabinet";

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      cabinet?: string;
      kpis?: KPICabinet;
      kpisN1?: Partial<KPICabinet>;
    };

    if (!body || !body.kpis) {
      return NextResponse.json(
        { error: "KPIs du cabinet requis" },
        { status: 400 }
      );
    }

    const cabinet = body.cabinet || "Cabinet EXPERTISE OHADA 360";
    const rapport = genererRapportDirection(cabinet, body.kpis, body.kpisN1);
    return NextResponse.json(rapport);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}


// Indicateurs réels du cabinet pour un mois (factures, temps, missions) et comparaison au même mois de l'an passé.
export async function GET(req: Request) {
  const { session, denied } = await requireStaffSession(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const mois = new URL(req.url).searchParams.get("mois") ?? new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(mois)) return NextResponse.json({ error: "Mois attendu au format AAAA-MM." }, { status: 400 });
  const [a, m] = mois.split("-").map(Number);
  const borne = (an: number, mo: number) => new Date(Date.UTC(an, mo - 1, 1));
  const charger = async (an: number) => {
    const debut = borne(an, m), fin = borne(an, m + 1);
    const [factures, temps, missions] = await Promise.all([
      prisma.invoice.findMany({ where: { OR: [{ issueDate: { gte: debut, lt: fin } }, { paidDate: { gte: debut, lt: fin } }, { status: { in: ["SENT", "OVERDUE"] } }] }, select: { total: true, status: true, issueDate: true, paidDate: true }, take: 20000 }),
      prisma.timeEntry.findMany({ where: { date: { lt: fin }, OR: [{ date: { gte: debut } }, { status: { not: "INVOICED" } }] }, select: { duration: true, status: true, date: true, user: { select: { firstName: true, lastName: true, costRate: true } }, mission: { select: { hourlyRate: true } } }, take: 50000 }),
      prisma.mission.findMany({ where: { status: { in: ["IN_PROGRESS", "PENDING_REVIEW", "COMPLETED"] } }, select: { status: true, deadline: true, startDate: true, updatedAt: true }, take: 20000 }),
    ]);
    return kpisReels({
      debut, fin, libelle: new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(debut),
      factures, missions,
      temps: temps.map((t) => ({ duration: t.duration, status: t.status, date: t.date, userNom: `${t.user.firstName} ${t.user.lastName}`.trim(), costRate: t.user.costRate ?? null, tauxFacturation: t.mission?.hourlyRate ?? null })),
    });
  };
  const [kpis, n1] = await Promise.all([charger(a), charger(a - 1)]);
  const cabinet = await prisma.cabinet.findFirst({ where: { id: session.cabinetId ?? "" }, select: { nom: true } }).catch(() => null);
  return NextResponse.json({ cabinet: cabinet?.nom ?? "Cabinet", kpis, kpisN1: { tauxRecouvrement_pct: n1.tauxRecouvrement_pct, factureEmises_XOF: n1.factureEmises_XOF }, rapport: genererRapportDirection(cabinet?.nom ?? "Cabinet", kpis, { tauxRecouvrement_pct: n1.tauxRecouvrement_pct, factureEmises_XOF: n1.factureEmises_XOF }) });
}
