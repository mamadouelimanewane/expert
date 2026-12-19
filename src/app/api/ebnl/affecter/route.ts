import { NextResponse } from "next/server";
import { prisma, prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// Rattachement analytique d'écritures à un projet et à une rubrique budgétaire.
// Ne change ni les comptes ni les montants : possible même sur une écriture validée.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { ecritureIds?: string[]; projetId?: string | null; rubrique?: string | null };
  const ids = (b.ecritureIds ?? []).filter((x) => /^[0-9a-f]{24}$/i.test(x)).slice(0, 500);
  if (!ids.length) return NextResponse.json({ error: "Aucune écriture choisie." }, { status: 400 });
  let clientId: string | undefined;
  if (b.projetId) {
    const p = await prisma.projetFinance.findFirst({ where: { id: b.projetId }, select: { clientId: true } });
    if (!p) return NextResponse.json({ error: "Projet introuvable." }, { status: 404 });
    clientId = p.clientId;
  }
  const r = await prismaSystem.tpeJournal.updateMany({
    where: { id: { in: ids }, cabinetId: session.cabinetId, ...(clientId ? { clientId } : {}) },
    data: { projetId: b.projetId ?? null, rubrique: b.projetId ? (b.rubrique?.toUpperCase().slice(0, 20) || null) : null },
  });
  return NextResponse.json({ affectees: r.count });
}
