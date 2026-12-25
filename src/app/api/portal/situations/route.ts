import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";

// Situations intermédiaires publiées par le cabinet, côté portail du client.
export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const situations = await prismaSystem.situationPubliee.findMany({ where: { cabinetId: owner.cabinetId, clientId: owner.id }, select: { id: true, exercice: true, periode: true, donnees: true, commentaire: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 12 });
    return NextResponse.json({ situations });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
