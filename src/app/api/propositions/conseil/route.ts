import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { normaliserDateISO } from "@/lib/validation";
import { conseilTarifaire, type Reference } from "@/lib/commercial/conseil-tarifaire";
import { totauxProposition, type LigneProposition } from "@/lib/propositions/regles";

// GET ?clientId=&type= : fourchette d'honoraires mensuels tirée des propositions acceptées du cabinet.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const type = u.searchParams.get("type") ?? undefined;
  if (!session.cabinetId || !isObjectId(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const depuis = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const [acceptees, ventes] = await Promise.all([
    prismaSystem.proposal.findMany({ where: { cabinetId: session.cabinetId, status: "SIGNED" }, select: { clientId: true, type: true, lignes: true, amount: true }, take: 2000 }),
    prismaSystem.tpeJournal.findMany({ where: { cabinetId: session.cabinetId, status: { not: "REJECTED" }, creditCompte: { startsWith: "70" } }, select: { clientId: true, date: true, montant: true }, take: 300_000 }),
  ]);
  const ca = new Map<string, number>();
  for (const v of ventes) { const d = normaliserDateISO(v.date); if (d && d >= depuis) ca.set(v.clientId, (ca.get(v.clientId) ?? 0) + v.montant); }
  const refs: Reference[] = acceptees.filter((p) => p.clientId !== clientId).map((p) => {
    const lignes = (p.lignes ?? []) as LigneProposition[];
    const mensuel = lignes.length ? totauxProposition(lignes).mensuelEquivalentHT : Math.round(p.amount / 12);
    return { mensuelHT: mensuel, chiffreAffaires: p.clientId ? ca.get(p.clientId) ?? null : null, type: p.type };
  }).filter((r) => r.mensuelHT > 0);
  return NextResponse.json({ chiffreAffairesClient: Math.round(ca.get(clientId) ?? 0) || null, ...conseilTarifaire(refs, { chiffreAffaires: ca.get(clientId) ?? null, type }) });
}
