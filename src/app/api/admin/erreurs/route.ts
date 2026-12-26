import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estOperateurSession } from "@/lib/ia/compteur";

// Erreurs des 7 derniers jours, regroupées (opérateurs de la plateforme seulement).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!estOperateurSession(session)) return NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (PLATEFORME_ADMINS)." }, { status: 403 });
  const erreurs = await prismaSystem.erreurApplication.findMany({ where: { createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } }, orderBy: { createdAt: "desc" }, take: 2000 });
  const groupes = new Map<string, { empreinte: string; message: string; chemin: string | null; pile: string | null; n: number; derniere: Date; premiere: Date }>();
  for (const e of erreurs) {
    const g = groupes.get(e.empreinte);
    if (g) { g.n++; g.premiere = e.createdAt; } else groupes.set(e.empreinte, { empreinte: e.empreinte, message: e.message, chemin: e.chemin, pile: e.pile, n: 1, derniere: e.createdAt, premiere: e.createdAt });
  }
  return NextResponse.json({ total: erreurs.length, groupes: [...groupes.values()].sort((a, b) => b.n - a.n) });
}
