import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";

// Clients du cabinet et leur référentiel ; bascule SYSCOHADA ↔ SYCEBNL.
export async function GET() {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const clients = await prisma.client.findMany({ select: { id: true, companyName: true, firstName: true, lastName: true, type: true, referentiel: true }, orderBy: { companyName: "asc" }, take: 2000 });
  return NextResponse.json({ clients: clients.map((c) => ({ id: c.id, nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client", type: c.type, referentiel: c.referentiel })) });
}

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const b = (await req.json().catch(() => ({}))) as { clientId?: string; referentiel?: string };
  if (!b.clientId || !["SYSCOHADA", "SYCEBNL"].includes(b.referentiel ?? "")) return NextResponse.json({ error: "Client et référentiel (SYSCOHADA ou SYCEBNL) requis." }, { status: 400 });
  const r = await prisma.client.updateMany({ where: { id: b.clientId, cabinetId: session.cabinetId }, data: { referentiel: b.referentiel } });
  if (!r.count) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
