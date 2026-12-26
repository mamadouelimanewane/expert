import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { impotsDifferes, type DifferenceManuelle } from "@/lib/consolidation/impots-differes";

/** Taux usuels proposés par défaut (%), à vérifier selon la législation en vigueur et le régime de l'entité. */
const TAUX_PAYS: Record<string, number> = { SN: 30, CI: 25 };
const listeManuelles = (j: unknown): DifferenceManuelle[] => (Array.isArray(j) ? (j as DifferenceManuelle[]) : []);

// GET : impôts différés du groupe de consolidation du cabinet.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const g = await prisma.consolidationGroup.findFirst({ where: { cabinetId: session.cabinetId }, include: { entities: { where: { cabinetId: session.cabinetId }, select: { id: true, name: true, country: true, tauxIS: true } }, eliminations: { where: { cabinetId: session.cabinetId } } } });
  if (!g) return NextResponse.json({ groupe: null });
  const tauxDefaut = g.tauxISDefaut ?? 30;
  const taux = new Map(g.entities.map((e) => [e.id, e.tauxIS ?? TAUX_PAYS[(e.country ?? "").toUpperCase().slice(0, 2)] ?? tauxDefaut]));
  const manuelles = listeManuelles(g.differencesTemporaires);
  return NextResponse.json({
    groupe: { id: g.id, nom: g.name, tauxISDefaut: tauxDefaut },
    entites: g.entities.map((e) => ({ ...e, tauxRetenu: taux.get(e.id), tauxSaisi: e.tauxIS != null })),
    manuelles,
    calcul: impotsDifferes(g.eliminations.map((e) => ({ id: e.id, type: e.type, debitAccount: e.debitAccount, creditAccount: e.creditAccount, amount: e.amount, buyerEntityId: e.buyerEntityId, sellerEntityId: e.sellerEntityId })), manuelles, taux, tauxDefaut),
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("taux"), tauxISDefaut: z.number().min(0).max(60), entites: z.array(z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i), tauxIS: z.number().min(0).max(60).nullable() })).max(200) }),
  z.object({ action: z.literal("ajouter"), libelle: z.string().trim().min(3).max(200), entityId: z.string().regex(/^[a-f0-9]{24}$/i).nullable(), base: z.number().positive(), sens: z.enum(["ACTIF", "PASSIF"]) }),
  z.object({ action: z.literal("retirer"), id: z.string().min(1).max(40) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const g = await prisma.consolidationGroup.findFirst({ where: { cabinetId: session.cabinetId }, select: { id: true, differencesTemporaires: true } });
  if (!g) return NextResponse.json({ error: "Aucun groupe de consolidation dans ce cabinet." }, { status: 404 });
  const b = p.data;
  if (b.action === "taux") {
    await prisma.consolidationGroup.update({ where: { id: g.id }, data: { tauxISDefaut: b.tauxISDefaut } });
    for (const e of b.entites) await prisma.consolidationEntity.updateMany({ where: { id: e.id, groupId: g.id, cabinetId: session.cabinetId }, data: { tauxIS: e.tauxIS } });
    return NextResponse.json({ ok: true });
  }
  const liste = listeManuelles(g.differencesTemporaires);
  if (b.action === "ajouter") {
    if (b.entityId && !(await prisma.consolidationEntity.findFirst({ where: { id: b.entityId, groupId: g.id, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Entité inconnue du groupe." }, { status: 400 });
    const nouvelle: DifferenceManuelle = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, libelle: b.libelle, entityId: b.entityId, base: b.base, sens: b.sens };
    await prisma.consolidationGroup.update({ where: { id: g.id }, data: { differencesTemporaires: [...liste, nouvelle] } });
    return NextResponse.json({ ok: true }, { status: 201 });
  }
  await prisma.consolidationGroup.update({ where: { id: g.id }, data: { differencesTemporaires: liste.filter((x) => x.id !== b.id) } });
  return NextResponse.json({ ok: true });
}
