import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { chargerParametres } from "@/lib/compta/serveur";

// État récapitulatif des retenues à la source opérées, par mois (compte des retenues à reverser).
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const { comptes } = await chargerParametres(clientId);
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: comptes.retenuesSource, credit: { gt: 0 } }, select: { date: true, libelle: true, credit: true, ecritureId: true }, orderBy: { date: "asc" }, take: 20000 });
  const tiersLignes = await prisma.ligneEcriture.findMany({ where: { ecritureId: { in: [...new Set(lignes.map((l) => l.ecritureId))] }, tiersId: { not: null } }, select: { ecritureId: true, tiersId: true } });
  const tiers = await prisma.tiersComptable.findMany({ where: { id: { in: [...new Set(tiersLignes.map((t) => t.tiersId!))] } }, select: { id: true, nom: true } });
  const mois = new Map<string, { mois: string; lignes: { date: Date; libelle: string; montant: number; tiers: string | null }[]; total: number }>();
  for (const l of lignes) {
    const m = l.date.toISOString().slice(0, 7);
    const x = mois.get(m) ?? { mois: m, lignes: [], total: 0 };
    const tid = tiersLignes.find((t) => t.ecritureId === l.ecritureId)?.tiersId;
    x.lignes.push({ date: l.date, libelle: l.libelle, montant: l.credit, tiers: tiers.find((t) => t.id === tid)?.nom ?? null });
    x.total = Math.round((x.total + l.credit) * 100) / 100;
    mois.set(m, x);
  }
  return NextResponse.json({ compte: comptes.retenuesSource, mois: [...mois.values()] });
}
