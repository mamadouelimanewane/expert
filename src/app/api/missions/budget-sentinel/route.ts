import { NextRequest, NextResponse } from "next/server";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import {
  calculerSizingMission,
  evaluerSentinelleBoniMali,
  MetriquesDossierSizing,
  DonneesSuiviMission,
} from "@/lib/ohada/mission-budget-sentinel";
import { AuditService } from "@/lib/audit";
import prisma from "@/lib/prisma";

// Missions en cours avec un budget d'heures : de quoi remplir la sentinelle avec des données réelles.
export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const missions = await prisma.mission.findMany({
    where: { status: { in: ["DRAFT", "IN_PROGRESS", "PENDING_REVIEW"] }, estimatedHours: { gt: 0 } },
    orderBy: { deadline: "asc" }, take: 300,
    select: { id: true, title: true, estimatedHours: true, hourlyRate: true, fixedPrice: true, client: { select: { companyName: true, firstName: true, lastName: true } }, timeEntries: { select: { duration: true } } },
  });
  return NextResponse.json({
    ok: true,
    missions: missions.map((m) => {
      const heuresPassees = Math.round(m.timeEntries.reduce((t, x) => t + x.duration, 0) * 10) / 10;
      const honoraires = m.fixedPrice ?? (m.hourlyRate && m.estimatedHours ? m.hourlyRate * m.estimatedHours : null);
      return { id: m.id, titre: m.title, client: m.client.companyName || `${m.client.firstName ?? ""} ${m.client.lastName ?? ""}`.trim(), heuresBudgetees: m.estimatedHours, heuresPassees, honoraires, tauxHoraire: m.hourlyRate ?? (honoraires && m.estimatedHours ? Math.round(honoraires / m.estimatedHours) : null) };
    }),
  });
}

export async function POST(req: NextRequest) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;

  try {
    const body = (await req.json()) as {
      mode: "SIZING" | "SENTINELLE";
      metriques?: MetriquesDossierSizing;
      suivi?: DonneesSuiviMission;
    };

    if (body.mode === "SIZING" && body.metriques) {
      const sizing = calculerSizingMission(body.metriques);
      await AuditService.log(session.id, "MISSION_SIZING_CALCUL", "missions", {
        heures: sizing.heuresTotalesRecommandees,
        honoraires: sizing.honorairesRecommandesHT,
      });
      return NextResponse.json({ ok: true, sizing });
    }

    if (body.mode === "SENTINELLE" && body.suivi) {
      const sentinelle = evaluerSentinelleBoniMali(body.suivi);
      await AuditService.log(session.id, "MISSION_SENTINELLE_EVAL", "missions", {
        statut: sentinelle.statutAlerte,
        ecart: sentinelle.ecartHeuresFinal,
      });
      return NextResponse.json({ ok: true, sentinelle });
    }

    return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Erreur de traitement" },
      { status: 400 }
    );
  }
}
