import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";

const corps = z.object({ clientId: z.string().regex(/^[0-9a-f]{24}$/), banque: z.string().trim().max(120), agence: z.string().trim().max(120).default(""), titulaire: z.string().trim().max(160).default(""), rib: z.string().trim().max(40), signataire: z.string().trim().max(120).default("") });

// PUT : compte de l'employeur à débiter, imprimé sur la lettre d'ordre de virement.
export async function PUT(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  const { clientId, ...compte } = r.data;
  const c = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, paieCompteDebit: true } });
  if (!c) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  await prisma.client.update({ where: { id: clientId }, data: { paieCompteDebit: compte } });
  await AuditService.log({ action: "UPDATE", entity: "CLIENT", entityId: clientId, oldValue: { paieCompteDebit: c.paieCompteDebit }, newValue: { paieCompteDebit: compte }, details: "Compte de paiement des salaires modifié" });
  return NextResponse.json({ ok: true });
}
