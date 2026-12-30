import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { SOURCES_CONSEIL } from "@/lib/conseil/recommandations-schema";

// Plan d'actions partagé par le cabinet : le client voit les recommandations rendues visibles, indique où il en est
// et laisse un commentaire. Il ne peut ni en créer, ni en supprimer, ni modifier leur contenu.
export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const recos = await prismaSystem.recommandationControle.findMany({ where: { cabinetId: owner.cabinetId, clientId: owner.id, visiblePortail: true, source: { in: [...SOURCES_CONSEIL] }, statut: { not: "ABANDONNEE" } }, select: { id: true, recommandation: true, constat: true, responsable: true, echeance: true, statut: true, priorite: true, commentaireClient: true }, orderBy: [{ statut: "asc" }, { echeance: "asc" }], take: 200 });
    return NextResponse.json({ actions: recos });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}

const corps = z.object({ id: z.string().regex(/^[0-9a-f]{24}$/i), statut: z.enum(["OUVERTE", "EN_COURS", "MISE_EN_OEUVRE"]), commentaire: z.string().trim().max(2000) });

export async function POST(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const p = corps.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
    const u = await prismaSystem.recommandationControle.updateMany({ where: { id: p.data.id, cabinetId: owner.cabinetId, clientId: owner.id, visiblePortail: true, source: { in: [...SOURCES_CONSEIL] } }, data: { statut: p.data.statut, commentaireClient: p.data.commentaire || null, majClientLe: new Date() } });
    return u.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Action introuvable." }, { status: 404 });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
