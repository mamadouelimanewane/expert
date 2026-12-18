import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { lancerAgentCloture } from "@/lib/agents/cloture-serveur";
import { dernierJour, type EcritureProposee } from "@/lib/agents/cloture";
import { ensureAccountingPeriodOpen } from "@/lib/accounting-period-lock";

export const maxDuration = 60;
const PERIODE = /^\d{4}-(0[1-9]|1[0-2])$/;

// GET ?clientId=&periode= : dernier passage de l'agent sur ce dossier et ce mois.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const periode = u.searchParams.get("periode") ?? "";
  if (!session.cabinetId || !isObjectId(clientId) || !PERIODE.test(periode)) return NextResponse.json({ error: "clientId et periode (AAAA-MM) requis." }, { status: 400 });
  const dernier = await prismaSystem.agentRun.findFirst({
    where: { cabinetId: session.cabinetId, type: "CLOTURE_MENSUELLE", clientId, periode },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ dernier });
}

// POST { action: "lancer", clientId, periode, synthese? } | { action: "appliquer", clientId, periode, propositions: EcritureProposee[] }
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const body = await req.json().catch(() => null) as { action?: string; clientId?: string; periode?: string; synthese?: boolean; propositions?: EcritureProposee[] } | null;
  const clientId = body?.clientId ?? "";
  const periode = body?.periode ?? "";
  if (!session.cabinetId || !isObjectId(clientId) || !PERIODE.test(periode)) return NextResponse.json({ error: "clientId et periode (AAAA-MM) requis." }, { status: 400 });

  if (body?.action === "appliquer") {
    const props = Array.isArray(body.propositions) ? body.propositions.slice(0, 50) : [];
    const valides = props.filter((p) => p && /^\d{3,8}$/.test(String(p.debitCompte)) && /^\d{3,8}$/.test(String(p.creditCompte)) && Number(p.montant) > 0);
    if (!valides.length) return NextResponse.json({ error: "Aucune écriture valide à créer." }, { status: 400 });
    const client = await prismaSystem.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
    if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
    const etat = await ensureAccountingPeriodOpen(clientId, periode);
    if (!etat.open) return NextResponse.json({ error: `La période ${periode} est verrouillée.` }, { status: 409 });
    const nom = client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Client";
    const date = dernierJour(periode);
    const crees = await prismaSystem.$transaction(valides.map((p) => prismaSystem.tpeJournal.create({
      data: {
        cabinetId: session.cabinetId, clientId, businessName: nom, periode, date,
        libelle: String(p.libelle).slice(0, 200), entree: 0, sortie: 0, source: "AGENT_CLOTURE",
        rawContent: String(p.justification ?? "").slice(0, 500), confidenceScore: 0,
        imputationNote: `Proposée par l'agent de clôture : ${String(p.justification ?? "").slice(0, 300)}`,
        debitCompte: String(p.debitCompte), debitIntitule: String(p.debitIntitule).slice(0, 120),
        creditCompte: String(p.creditCompte), creditIntitule: String(p.creditIntitule).slice(0, 120),
        montant: Math.round(Number(p.montant)), status: "PENDING",
      },
    })));
    return NextResponse.json({ creees: crees.length });
  }

  const r = await lancerAgentCloture({ cabinetId: session.cabinetId, clientId, periode, userId: session.id, avecSynthese: !!body?.synthese });
  if (!r) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  return NextResponse.json({ resultat: r });
}
