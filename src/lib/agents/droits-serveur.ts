import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { refusAgents } from "./acces";
import { peutConfigurerAgents, peutLancerAgents } from "./regles-agents";

/**
 * Contrôle d'accès commun aux agents : offre (Gold quand la restriction est active),
 * puis droit de lancer (réglage du cabinet) ou de configurer (administrateurs et experts).
 */
export async function controleAgents(session: { cabinetId: string | null; role: string }, action: "lancer" | "configurer"): Promise<NextResponse | null> {
  const refus = await refusAgents(session.cabinetId);
  if (refus) return refus;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  if (action === "configurer") {
    return peutConfigurerAgents(session.role) ? null : NextResponse.json({ error: "Seuls les administrateurs et les experts du cabinet peuvent configurer les agents." }, { status: 403 });
  }
  const c = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { agentsLancement: true } });
  return peutLancerAgents(session.role, c?.agentsLancement) ? null : NextResponse.json({ error: "Votre cabinet réserve le lancement des agents aux administrateurs et aux experts." }, { status: 403 });
}
