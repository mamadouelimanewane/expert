import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { inventaire } from "@/lib/public/matieres";

// Procès-verbal d'inventaire : quantités comptées contre stock théorique (calcul, rien n'est enregistré).
export async function POST(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { clientId?: string; comptages?: Record<string, number> };
  if (!b.clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const comptages = Object.fromEntries(Object.entries(b.comptages ?? {}).filter(([, v]) => Number.isFinite(Number(v))).map(([k, v]) => [k, Number(v)]));
  const [articles, mouvements] = await Promise.all([
    prisma.articleMatiere.findMany({ where: { clientId: b.clientId }, select: { id: true, code: true, designation: true }, orderBy: { code: "asc" } }),
    prisma.mouvementMatiere.findMany({ where: { clientId: b.clientId } }),
  ]);
  return NextResponse.json(inventaire(articles, mouvements, comptages));
}
