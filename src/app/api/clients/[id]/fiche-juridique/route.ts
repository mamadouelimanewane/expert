import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AuditService } from "@/lib/audit";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { ficheJuridiqueSchema, lireFiche } from "@/lib/clients/fiche-juridique";

type Params = { params: Promise<{ id: string }> };

// GET : fiche juridique et fiscale du dossier (renseignements des déclarations d'existence et de cessation).
export async function GET(_req: Request, { params }: Params) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
  const c = await prisma.client.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, country: true, formeJuridique: true, rccm: true, ninea: true, ifu: true, nif: true, address: true, city: true, phone: true, email: true, fiscalRegime: true, sector: true, ficheJuridique: true } });
  if (!c) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  const { ficheJuridique, ...client } = c;
  return NextResponse.json({ client, fiche: lireFiche(ficheJuridique) });
}

// PUT : enregistre la fiche complète (contrôlée), avec trace d'audit.
export async function PUT(req: Request, { params }: Params) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!isObjectId(id)) return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
  const p = ficheJuridiqueSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: `${p.error.issues[0]?.path.join(".")} : ${p.error.issues[0]?.message}` }, { status: 400 });
  const avant = await prisma.client.findFirst({ where: { id, cabinetId: session.cabinetId }, select: { ficheJuridique: true } });
  if (!avant) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  const r = await prisma.client.updateMany({ where: { id, cabinetId: session.cabinetId }, data: { ficheJuridique: p.data } });
  if (!r.count) return NextResponse.json({ error: "Client introuvable" }, { status: 404 });
  await AuditService.log({ action: "UPDATE", entity: "CLIENT", entityId: id, oldValue: { ficheJuridique: avant.ficheJuridique }, newValue: { ficheJuridique: p.data }, details: "Fiche juridique et fiscale modifiée" });
  return NextResponse.json({ fiche: p.data });
}
