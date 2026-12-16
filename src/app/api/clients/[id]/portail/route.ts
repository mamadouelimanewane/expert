import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuditService } from "@/lib/audit";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { MODULES, SEGMENTS, configEffective, validerConfig } from "@/lib/portail/segments";

type Params = { params: Promise<{ id: string }> };

// Configuration du portail d'un client : segment (TPE, PME, grande entreprise)
// et modules visibles.

async function profil(id: string) {
  return prisma.client.findUnique({
    where: { id },
    select: { id: true, companyName: true, fiscalRegime: true, portailConfig: true, _count: { select: { employees: true, consolidationEntities: true } } },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const client = await profil(id);
  if (!client) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  const config = configEffective(client.portailConfig, { fiscalRegime: client.fiscalRegime, nbSalaries: client._count.employees, nbEntitesConsolidees: client._count.consolidationEntities });
  return NextResponse.json({ config, segments: SEGMENTS, modules: MODULES });
}

export async function PATCH(request: Request, { params }: Params) {
  const { denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  const v = validerConfig(await request.json().catch(() => null));
  if (!v.ok) return NextResponse.json({ error: v.erreur }, { status: 400 });
  const client = await profil(id);
  if (!client) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  await prisma.client.update({ where: { id }, data: { portailConfig: v.valeur } });
  await AuditService.log({ action: "UPDATE", entity: "CLIENT", entityId: id, details: `Portail configuré (${v.valeur.segment}) pour ${client.companyName ?? id}`, newValue: v.valeur }).catch(() => undefined);
  const config = configEffective(v.valeur, { fiscalRegime: client.fiscalRegime, nbSalaries: client._count.employees, nbEntitesConsolidees: client._count.consolidationEntities });
  return NextResponse.json({ config });
}
