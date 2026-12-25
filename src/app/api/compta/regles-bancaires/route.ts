import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { reglesAProposer } from "@/lib/compta/regles-bancaires";

// Règles bancaires du dossier et du cabinet, et règles proposées d'après les rapprochements déjà faits.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const regles = await prisma.regleBancaire.findMany({ where: { OR: [{ clientId }, { clientId: null }] }, orderBy: [{ priorite: "desc" }, { createdAt: "asc" }] });
  const liens = await prisma.rapprochementJournal.findMany({ where: { clientId }, select: { ligneReleveId: true, ligneEcritureId: true }, orderBy: { createdAt: "desc" }, take: 3000 });
  const [releves, lignesBanque] = await Promise.all([
    prisma.ligneReleveBancaire.findMany({ where: { clientId, id: { in: liens.map((l) => l.ligneReleveId) } }, select: { id: true, libelle: true, sens: true } }),
    prisma.ligneEcriture.findMany({ where: { clientId, id: { in: liens.map((l) => l.ligneEcritureId) } }, select: { id: true, ecritureId: true, compte: true } }),
  ]);
  const contreparties = await prisma.ligneEcriture.findMany({ where: { clientId, validee: true, ecritureId: { in: lignesBanque.map((l) => l.ecritureId) }, NOT: { compte: { startsWith: "5" } } }, select: { ecritureId: true, compte: true, debit: true, credit: true } });
  const principale = new Map<string, string>();
  for (const c of contreparties.filter((x) => !x.compte.startsWith("44"))) { const p = principale.get(c.ecritureId); if (!p) principale.set(c.ecritureId, c.compte); }
  const obs = liens.flatMap((l) => { const r = releves.find((x) => x.id === l.ligneReleveId), b = lignesBanque.find((x) => x.id === l.ligneEcritureId); const c = b && principale.get(b.ecritureId); return r && c ? [{ libelle: r.libelle, sens: r.sens, compte: c }] : []; });
  return NextResponse.json({ regles, propositions: reglesAProposer(obs, regles) });
}

const regle = z.object({ motif: z.string().trim().min(3).max(60), sens: z.enum(["IN", "OUT", "TOUS"]).default("TOUS"), compte: z.string().regex(/^[1-8]\d{2,11}$/), tiersId: zId.nullable().optional(), tauxTVA: z.number().min(0).max(30).default(0), libelle: z.string().trim().max(120).optional(), priorite: z.number().int().min(-10).max(10).default(0), commune: z.boolean().default(false) });
export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.discriminatedUnion("action", [
    regle.extend({ action: z.literal("creer"), clientId: zId }),
    z.object({ action: z.literal("basculer"), clientId: zId, id: zId }),
    z.object({ action: z.literal("supprimer"), clientId: zId, id: zId }),
  ]).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (b.action === "creer") {
    if (b.commune && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Seuls un administrateur ou un expert créent une règle commune au cabinet." }, { status: 403 });
    const r = await prisma.regleBancaire.create({ data: { cabinetId: session.cabinetId, clientId: b.commune ? null : b.clientId, motif: b.motif, sens: b.sens, compte: b.compte, tiersId: b.commune ? null : b.tiersId ?? null, tauxTVA: b.tauxTVA, libelle: b.libelle ?? null, priorite: b.priorite } });
    return NextResponse.json({ regle: r }, { status: 201 });
  }
  const r = await prisma.regleBancaire.findFirst({ where: { id: b.id, OR: [{ clientId: b.clientId }, { clientId: null }] } });
  if (!r) return NextResponse.json({ error: "Règle introuvable." }, { status: 404 });
  if (!r.clientId && !["ADMIN", "EXPERT"].includes(session.role)) return NextResponse.json({ error: "Règle commune : réservée à un administrateur ou un expert." }, { status: 403 });
  if (b.action === "basculer") await prisma.regleBancaire.update({ where: { id: r.id }, data: { actif: !r.actif } });
  else await prisma.regleBancaire.delete({ where: { id: r.id } });
  return NextResponse.json({ ok: true });
}
