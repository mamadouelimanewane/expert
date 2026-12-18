import { NextResponse } from "next/server";
import { refusAgents } from "@/lib/agents/acces";
import { requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { CreditsIAEpuises } from "@/lib/ia/compteur";
import { lancerRisquesAudit } from "@/lib/agents/serveur-agents";

export const maxDuration = 90;

// POST { clientId, exercice } → risques d'anomalies significatives suggérés, fondés sur les indices chiffrés du dossier.
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  const b = await req.json().catch(() => null) as { clientId?: string; exercice?: string } | null;
  if (!session.cabinetId || !isObjectId(b?.clientId ?? "")) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const exercice = /^\d{4}$/.test(b?.exercice ?? "") ? b!.exercice! : String(new Date().getFullYear() - 1);
  try {
    const r = await lancerRisquesAudit({ cabinetId: session.cabinetId, clientId: b!.clientId!, exercice, userId: session.id });
    if (!r) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof CreditsIAEpuises) return NextResponse.json({ error: e.message }, { status: 402 });
    return NextResponse.json({ error: e instanceof Error ? `Analyse impossible : ${e.message}` : "Analyse impossible." }, { status: 503 });
  }
}
