import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { estTypeEntite } from "@/lib/public/gouvernance";

const nom = (c: { companyName: string | null; firstName: string | null; lastName: string | null }) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";

// Clients du cabinet et leur qualité d'entité publique (loi 2022-08).
export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clients = await prisma.client.findMany({ select: { id: true, companyName: true, firstName: true, lastName: true, type: true, secteurPublic: true, tutelle: true }, orderBy: { companyName: "asc" }, take: 2000 });
  return NextResponse.json({ clients: clients.map((c) => ({ id: c.id, nom: nom(c), type: c.type, secteurPublic: c.secteurPublic ?? null, tutelle: c.tutelle ?? null })) });
}

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { clientId?: string; secteurPublic?: string | null; tutelle?: string | null };
  if (!b.clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  if (b.secteurPublic && !estTypeEntite(b.secteurPublic)) return NextResponse.json({ error: "Catégorie d'entité inconnue." }, { status: 400 });
  const r = await prisma.client.updateMany({ where: { id: b.clientId, cabinetId: session.cabinetId }, data: { secteurPublic: b.secteurPublic || null, tutelle: b.tutelle?.trim().slice(0, 200) || null } });
  if (!r.count) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
