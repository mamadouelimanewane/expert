import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";

// Questions du cabinet sur des écritures, visibles sur le portail du client, et réponses du client.
export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const where = { cabinetId: owner.cabinetId, clientId: owner.id };
    const ouvertes = await prismaSystem.commentaireEcriture.findMany({ where: { ...where, visibleClient: true, resolu: false }, select: { ecritureId: true }, distinct: ["ecritureId"], take: 100 });
    const ids = ouvertes.map((o) => o.ecritureId);
    if (!ids.length) return NextResponse.json({ questions: [] });
    const [ecritures, fils, montants] = await Promise.all([
      prismaSystem.ecritureComptable.findMany({ where: { ...where, id: { in: ids } }, select: { id: true, date: true, libelle: true, piece: true } }),
      prismaSystem.commentaireEcriture.findMany({ where: { ...where, ecritureId: { in: ids }, visibleClient: true }, select: { id: true, ecritureId: true, texte: true, origine: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
      prismaSystem.ligneEcriture.groupBy({ by: ["ecritureId"], where: { ...where, ecritureId: { in: ids } }, _sum: { debit: true } }),
    ]);
    return NextResponse.json({ questions: ecritures.map((e) => ({ ...e, montant: montants.find((m) => m.ecritureId === e.id)?._sum.debit ?? 0, messages: fils.filter((f) => f.ecritureId === e.id) })) });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}

export async function POST(req: NextRequest) {
  const p = z.object({ ecritureId: z.string().regex(/^[a-f0-9]{24}$/i), texte: z.string().trim().min(1).max(2000) }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "Réponse invalide." }, { status: 400 });
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const where = { cabinetId: owner.cabinetId, clientId: owner.id };
    const question = await prismaSystem.commentaireEcriture.findFirst({ where: { ...where, ecritureId: p.data.ecritureId, visibleClient: true, resolu: false }, select: { id: true } });
    if (!question) return NextResponse.json({ error: "Aucune question ouverte sur cette opération." }, { status: 404 });
    await prismaSystem.commentaireEcriture.create({ data: { ...where, ecritureId: p.data.ecritureId, auteur: owner.name ?? "Client", texte: p.data.texte, visibleClient: true, origine: "CLIENT" } });
    return NextResponse.json({ ok: true }, { status: 201 });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
