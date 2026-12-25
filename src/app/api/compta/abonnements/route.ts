import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { genererAbonnements } from "@/lib/compta/abonnements-serveur";

// Abonnements : un modèle d'écriture et un montant, générés en brouillon chaque mois.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const abonnements = await prisma.abonnementEcriture.findMany({ where: { clientId }, orderBy: { createdAt: "desc" } });
  const modeles = await prisma.modeleEcriture.findMany({ where: { id: { in: abonnements.map((a) => a.modeleId) } }, select: { id: true, nom: true } });
  return NextResponse.json({ abonnements: abonnements.map((a) => ({ ...a, modele: modeles.find((m) => m.id === a.modeleId)?.nom ?? "modèle supprimé" })) });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, modeleId: zId, montant: z.number().positive(), jour: z.number().int().min(1).max(31), debut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), fin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() }),
  z.object({ action: z.literal("basculer"), clientId: zId, id: zId }),
  z.object({ action: z.literal("generer"), clientId: zId }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 403 });
  if (b.action === "creer") {
    if (!(await prisma.modeleEcriture.findFirst({ where: { id: b.modeleId, OR: [{ clientId: b.clientId }, { clientId: null }] }, select: { id: true } }))) return NextResponse.json({ error: "Modèle introuvable." }, { status: 404 });
    const a = await prisma.abonnementEcriture.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, modeleId: b.modeleId, montant: b.montant, jour: b.jour, debut: new Date(`${b.debut}T00:00:00Z`), fin: b.fin ? new Date(`${b.fin}T23:59:59Z`) : null } });
    return NextResponse.json({ abonnement: a }, { status: 201 });
  }
  if (b.action === "basculer") {
    const a = await prisma.abonnementEcriture.findFirst({ where: { id: b.id, clientId: b.clientId } });
    if (!a) return NextResponse.json({ error: "Abonnement introuvable." }, { status: 404 });
    await prisma.abonnementEcriture.update({ where: { id: a.id }, data: { actif: !a.actif } });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json(await genererAbonnements(new Date(), { cabinetId: session.cabinetId, clientId: b.clientId }));
}
