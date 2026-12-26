import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";

const corps = z.object({
  statut: z.enum(["ACTIVE", "SUSPENDUE", "TERMINEE"]).optional(),
  valeur: z.number().positive().max(1e11).optional(),
  fin: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullable().optional(),
  plafondTotal: z.number().positive().max(1e12).nullable().optional(),
});

// PATCH : suspension, reprise, fin, nouveau montant ou plafond.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const x = await prisma.retenueSalaire.findFirst({ where: { id, cabinetId: session.cabinetId } });
  if (!x) return NextResponse.json({ error: "Retenue introuvable." }, { status: 404 });
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  if (r.data.valeur != null && x.mode === "POURCENT_NET" && r.data.valeur > 100) return NextResponse.json({ error: "Pourcentage supérieur à 100." }, { status: 400 });
  const out = await prisma.retenueSalaire.update({ where: { id }, data: r.data });
  await AuditService.log({ action: "UPDATE", entity: "RETENUE_SALAIRE", entityId: id, oldValue: { statut: x.statut, valeur: x.valeur, fin: x.fin, plafondTotal: x.plafondTotal }, newValue: r.data, details: `Retenue sur salaire modifiée : ${x.libelle}` });
  return NextResponse.json({ retenue: out });
}
