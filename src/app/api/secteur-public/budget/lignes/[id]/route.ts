import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { refusSiArrete } from "@/lib/public/arrete";
import { creditsOuverts } from "@/lib/public/budget";

// Modification des crédits d'une ligne (virement, budget rectificatif). Refuse de ramener les crédits sous les engagements.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { variation?: number; libelle?: string };
  const ligne = await prisma.ligneBudgetPublic.findFirst({ where: { id } });
  if (!ligne) return NextResponse.json({ error: "Ligne introuvable." }, { status: 404 });
  const arrete = await refusSiArrete(ligne.clientId, ligne.exercice);
  if (arrete) return arrete;
  const variation = Number(b.variation) || 0;
  const modifications = Math.round((ligne.modifications + variation) * 100) / 100;
  if (ligne.nature === "DEPENSE" && variation < 0) {
    const ops = await prisma.operationBudgetPublic.findMany({ where: { ligneId: id }, select: { engage: true } });
    const engage = ops.reduce((t, o) => t + o.engage, 0);
    if (creditsOuverts({ creditInitial: ligne.creditInitial, modifications }) < engage) return NextResponse.json({ error: `Les crédits ne peuvent descendre sous les engagements (${Math.round(engage).toLocaleString("fr-FR")} F).` }, { status: 400 });
  }
  if (creditsOuverts({ creditInitial: ligne.creditInitial, modifications }) < 0) return NextResponse.json({ error: "Crédits négatifs impossibles." }, { status: 400 });
  const maj = await prisma.ligneBudgetPublic.update({ where: { id }, data: { modifications, ...(b.libelle?.trim() ? { libelle: b.libelle.trim().slice(0, 200) } : {}) } });
  return NextResponse.json({ ligne: maj });
}
