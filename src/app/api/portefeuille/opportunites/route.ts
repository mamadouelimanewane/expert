import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { chargerPortefeuille } from "@/lib/portefeuille/donnees-dossiers";
import { detecterOpportunites } from "@/lib/portefeuille/detecteur-missions";

// GET  : opportunités de mission détectées dans le portefeuille.
// POST : { clientId, code } → crée la mission correspondante en brouillon,
//        pour que l'associé fixe honoraires et calendrier avant de la proposer.

export const maxDuration = 60;

export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const portefeuille = await chargerPortefeuille(session.cabinetId);
  const dossiers = portefeuille
    .map((d) => ({ clientId: d.clientId, nom: d.nom, opportunites: detecterOpportunites(d.donnees, d.missionsActives) }))
    .filter((d) => d.opportunites.length > 0)
    .sort((a, b) => Math.min(...a.opportunites.map((o) => o.priorite)) - Math.min(...b.opportunites.map((o) => o.priorite)));
  return NextResponse.json({ dossiersAnalyses: portefeuille.length, dossiers });
}

export async function POST(request: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { clientId?: unknown; code?: unknown } | null;
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  const dossier = (await chargerPortefeuille(session.cabinetId)).find((d) => d.clientId === clientId);
  const opp = dossier ? detecterOpportunites(dossier.donnees, dossier.missionsActives).find((o) => o.code === body?.code) : undefined;
  if (!dossier || !opp) return NextResponse.json({ error: "Opportunité introuvable ou déjà couverte par une mission en cours." }, { status: 404 });

  const mission = await prisma.mission.create({
    data: {
      cabinetId: session.cabinetId,
      clientId,
      title: opp.titre,
      description: `${opp.pourquoi}\n\n${opp.argument}\n\n(Opportunité détectée par Cabinet 360 — honoraires et calendrier à fixer.)`,
      type: opp.type,
      status: "DRAFT",
      startDate: new Date(),
      createdById: session.id,
    },
    select: { id: true },
  });
  await AuditService.log({ action: "MISSION_DEPUIS_OPPORTUNITE", entity: "Mission", entityId: mission.id, details: JSON.stringify({ code: opp.code, clientId }) }).catch(() => undefined);
  return NextResponse.json({ missionId: mission.id }, { status: 201 });
}
