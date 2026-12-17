import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";

// GET ?type=&clientId= : derniers passages des agents (journal de ce qu'ils ont fait).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const u = new URL(req.url);
  const type = u.searchParams.get("type");
  const clientId = u.searchParams.get("clientId");
  const runs = await prismaSystem.agentRun.findMany({
    where: { cabinetId: session.cabinetId, ...(type ? { type: type.slice(0, 60) } : {}), ...(clientId && isObjectId(clientId) ? { clientId } : {}) },
    orderBy: { createdAt: "desc" }, take: 30,
  });
  return NextResponse.json({ runs });
}
