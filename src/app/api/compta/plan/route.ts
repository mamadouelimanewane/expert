import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { intituleCompte } from "@/lib/compta/plan";
import { PLAN_REFERENCE } from "@/lib/compta/plan-reference";
import { chargerParametres } from "@/lib/compta/serveur";

// Plan comptable du dossier : comptes détaillés, avec le plan de référence à trois chiffres.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const comptes = await prisma.compteDossier.findMany({ where: { clientId }, orderBy: { numero: "asc" }, take: 5000 });
  return NextResponse.json({ comptes, reference: PLAN_REFERENCE });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("creer"), clientId: zId, numero: z.string().regex(/^[1-9]\d{2,11}$/), intitule: z.string().trim().min(1).max(120) }),
  z.object({ action: z.literal("initialiser"), clientId: zId }),
  z.object({ action: z.literal("modifier"), clientId: zId, id: zId, intitule: z.string().trim().min(1).max(120).optional(), actif: z.boolean().optional() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  if (!(await prisma.client.findFirst({ where: { id: b.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (b.action === "creer") {
    try { return NextResponse.json({ compte: await prisma.compteDossier.create({ data: { cabinetId: session.cabinetId, clientId: b.clientId, numero: b.numero, intitule: b.intitule } }) }, { status: 201 }); }
    catch { return NextResponse.json({ error: "Ce compte existe déjà dans le plan du dossier." }, { status: 409 }); }
  }
  if (b.action === "modifier") {
    const r = await prisma.compteDossier.updateMany({ where: { id: b.id, clientId: b.clientId }, data: { ...(b.intitule ? { intitule: b.intitule } : {}), ...(b.actif !== undefined ? { actif: b.actif } : {}) } });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  }
  // Initialisation : comptes déjà utilisés dans les écritures, comptes par défaut du dossier, collectifs des tiers.
  const [utilises, params, tiers, existants] = await Promise.all([
    prisma.ligneEcriture.findMany({ where: { clientId: b.clientId }, select: { compte: true, libelle: true }, distinct: ["compte"], take: 5000 }),
    chargerParametres(b.clientId),
    prisma.tiersComptable.findMany({ where: { clientId: b.clientId }, select: { compteCollectif: true }, distinct: ["compteCollectif"] }),
    prisma.compteDossier.findMany({ where: { clientId: b.clientId }, select: { numero: true } }),
  ]);
  const deja = new Set(existants.map((c) => c.numero));
  const nouveaux = new Map<string, string>();
  for (const n of [...utilises.map((u) => u.compte), ...Object.values(params.comptes), ...tiers.map((t) => t.compteCollectif)]) if (!deja.has(n) && !nouveaux.has(n)) nouveaux.set(n, intituleCompte(n) || utilises.find((u) => u.compte === n)?.libelle || `Compte ${n}`);
  if (nouveaux.size) await prisma.compteDossier.createMany({ data: [...nouveaux.entries()].map(([numero, intitule]) => ({ cabinetId: session.cabinetId, clientId: b.clientId, numero, intitule: intitule.slice(0, 120) })) });
  return NextResponse.json({ ajoutes: nouveaux.size });
}
