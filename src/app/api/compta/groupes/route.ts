import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";

// Groupes de sociétés (multisociété) : création, modification, liste ; ?clientId= donne les groupes d'une société.
const nomDe = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim();

export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (clientId && !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId invalide." }, { status: 400 });
  const groupes = await prisma.groupeSocietes.findMany({ where: clientId ? { societes: { has: clientId } } : {}, orderBy: { nom: "asc" } });
  const ids = [...new Set(groupes.flatMap((g) => g.societes))];
  const clients = await prisma.client.findMany({ where: { id: { in: ids } }, select: { id: true, companyName: true, firstName: true, lastName: true } });
  return NextResponse.json({ groupes: groupes.map((g) => ({ ...g, societes: g.societes.map((id) => ({ id, nom: nomDe(clients.find((c) => c.id === id) ?? { companyName: "(dossier retiré)", firstName: null, lastName: null }) })) })) });
}

const schema = z.object({ id: zId.optional(), nom: z.string().trim().min(2).max(120), societes: z.array(zId).min(2).max(50), meneId: zId.nullable().optional() });
export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const societes = [...new Set(p.data.societes)];
  if ((await prisma.client.count({ where: { id: { in: societes } } })) !== societes.length) return NextResponse.json({ error: "Dossier introuvable dans le cabinet." }, { status: 404 });
  if (p.data.meneId && !societes.includes(p.data.meneId)) return NextResponse.json({ error: "La tête de groupe doit faire partie du groupe." }, { status: 400 });
  const data = { nom: p.data.nom, societes, meneId: p.data.meneId ?? null };
  if (p.data.id) {
    const r = await prisma.groupeSocietes.updateMany({ where: { id: p.data.id }, data });
    return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Groupe introuvable." }, { status: 404 });
  }
  const g = await prisma.groupeSocietes.create({ data: { ...data, cabinetId: session.cabinetId } });
  return NextResponse.json({ groupe: g }, { status: 201 });
}

export async function DELETE(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff(["ADMIN", "EXPERT"]);
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !OBJECT_ID.test(id)) return NextResponse.json({ error: "id requis." }, { status: 400 });
  await prisma.groupeSocietes.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
