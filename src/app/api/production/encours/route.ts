import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { analyserMission, synthese, type Temps } from "@/lib/production/encours";
import { creerFactureAvecNumero } from "@/lib/facturation/numerotation";

// GET  : encours non facturé et alertes de budget de toutes les missions ouvertes
//        (et des missions terminées avec un reste à facturer).
// POST { missionId } : facture brouillon des travaux validés non facturés ; les
//        temps concernés sont rattachés à la facture et sortent de l'encours.

export const maxDuration = 60;

type MissionBrute = { id: string; title: string; type: string; status: string; startDate: Date; deadline: Date | null; endDate: Date | null; estimatedHours: number | null; hourlyRate: number | null; fixedPrice: number | null; clientId: string; client: { companyName: string | null; firstName: string | null; lastName: string | null } };
type TempsBrut = { id: string; date: Date; duration: number; status: Temps["statut"]; invoiceId: string | null; missionId: string | null; user: { costRate: number | null } };

async function charger() {
  const missions = (await prisma.mission.findMany({
    where: { status: { not: "CANCELLED" } },
    select: { id: true, title: true, type: true, status: true, startDate: true, deadline: true, endDate: true, estimatedHours: true, hourlyRate: true, fixedPrice: true, clientId: true, client: { select: { companyName: true, firstName: true, lastName: true } } },
    take: 2000,
  })) as MissionBrute[];
  const temps = (await prisma.timeEntry.findMany({
    where: { missionId: { in: missions.map((m) => m.id) } },
    select: { id: true, date: true, duration: true, status: true, invoiceId: true, missionId: true, user: { select: { costRate: true } } },
    take: 50_000,
  })) as TempsBrut[];
  const parMission = new Map<string, Temps[]>();
  for (const t of temps) {
    const l = parMission.get(t.missionId!) ?? [];
    l.push({ id: t.id, date: t.date, duree: t.duration, statut: t.status, facture: !!t.invoiceId, coutHoraire: t.user?.costRate ?? null });
    parMission.set(t.missionId!, l);
  }
  const aujourdHui = new Date();
  const analyses = missions.map((m) => analyserMission({
    id: m.id, titre: m.title, client: m.client.companyName || `${m.client.firstName ?? ""} ${m.client.lastName ?? ""}`.trim(), type: m.type, statut: m.status,
    debut: m.startDate, echeance: m.deadline ?? m.endDate, heuresBudget: m.estimatedHours, tauxHoraire: m.hourlyRate, forfait: m.fixedPrice,
  }, parMission.get(m.id) ?? [], aujourdHui));
  return { missions, analyses };
}

export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { analyses } = await charger();
  const utiles = analyses.filter((a) => a.heures > 0 && (a.statut !== "COMPLETED" || a.valeurEncours > 0));
  utiles.sort((a, b) => b.alertes.filter((x) => x.niveau === "ROUGE").length - a.alertes.filter((x) => x.niveau === "ROUGE").length || b.valeurEncours - a.valeurEncours);
  return NextResponse.json({ synthese: synthese(utiles), missions: utiles });
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const b = (await request.json().catch(() => null)) as { missionId?: unknown } | null;
  const missionId = typeof b?.missionId === "string" && /^[a-f0-9]{24}$/i.test(b.missionId) ? b.missionId : "";
  const { missions, analyses } = await charger();
  const mission = missions.find((m) => m.id === missionId);
  const a = analyses.find((x) => x.missionId === missionId);
  if (!mission || !a) return NextResponse.json({ error: "Mission introuvable." }, { status: 404 });
  if (a.valeurEncours <= 0 || !a.entreesAFacturer.length) return NextResponse.json({ error: "Rien à facturer : aucun temps validé non facturé, ou mission sans taux ni forfait." }, { status: 409 });

  const designation = mission.fixedPrice
    ? `Honoraires — ${mission.title} — avancement des travaux (${a.heuresEncours} h)`
    : `Honoraires — ${mission.title} — ${a.heuresEncours} h à ${Math.round(mission.hourlyRate ?? 0).toLocaleString("fr-FR")} FCFA`;
  const sousTotal = a.valeurEncours;
  const echeance = new Date(Date.now() + 30 * 86_400_000);
  const facture = await creerFactureAvecNumero({
    cabinetId: session.cabinetId, issueDate: new Date(), dueDate: echeance, status: "DRAFT",
    subtotal: sousTotal, taxRate: 18, taxAmount: Math.round(sousTotal * 0.18), total: sousTotal + Math.round(sousTotal * 0.18),
    notes: `Facture préparée depuis l'encours de la mission « ${mission.title} ». À vérifier avant envoi.`, clientId: mission.clientId,
    lines: [{ designation, quantity: 1, unitPrice: sousTotal, amount: sousTotal }],
  }, session.cabinetId!);
  await prisma.timeEntry.updateMany({ where: { id: { in: a.entreesAFacturer }, invoiceId: null }, data: { invoiceId: facture.id, status: "INVOICED" } });
  return NextResponse.json({ factureId: facture.id, numero: facture.invoiceNumber, montantHT: sousTotal }, { status: 201 });
}
