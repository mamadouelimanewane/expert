import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";

// GET ?clientId= : ce que le cabinet a appris sur ce dossier.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const clientId = new URL(req.url).searchParams.get("clientId");
  if (!clientId || !isObjectId(clientId) || !session.cabinetId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const memoires = await prismaSystem.memoireImputation.findMany({
    where: { cabinetId: session.cabinetId, clientId },
    orderBy: [{ validations: "desc" }, { derniereFois: "desc" }],
    take: 500,
  });
  return NextResponse.json({ memoires });
}

// DELETE ?id= : oublier une imputation apprise (elle était fausse).
export async function DELETE(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !isObjectId(id) || !session.cabinetId) return NextResponse.json({ error: "id requis." }, { status: 400 });
  const r = await prismaSystem.memoireImputation.deleteMany({ where: { id, cabinetId: session.cabinetId } });
  if (r.count !== 1) return NextResponse.json({ error: "Introuvable." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
