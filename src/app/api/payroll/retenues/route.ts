import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";

const ID = z.string().regex(/^[0-9a-f]{24}$/);
const MOIS = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const corps = z.object({
  clientId: ID, employeeId: ID,
  type: z.enum(["SAISIE", "CESSION", "AUTRE"]),
  libelle: z.string().trim().min(1).max(120),
  beneficiaire: z.string().trim().max(120).optional(), reference: z.string().trim().max(80).optional(),
  mode: z.enum(["MONTANT", "POURCENT_NET"]), valeur: z.number().positive().max(1e11),
  plafondTotal: z.number().positive().max(1e12).nullable().optional(),
  debut: MOIS, fin: MOIS.nullable().optional(),
}).refine((x) => x.mode !== "POURCENT_NET" || x.valeur <= 100, { message: "Pourcentage supérieur à 100." }).refine((x) => !x.fin || x.fin >= x.debut, { message: "Fin avant le début." });

// POST : retenue récurrente sur le net (saisie-arrêt, cession, cotisation volontaire…).
export async function POST(req: Request) {
  const { session, denied } = await requireWriteAccess();
  if (denied) return denied;
  const r = corps.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: r.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  const b = r.data;
  if (!(await prisma.employee.findFirst({ where: { id: b.employeeId, clientId: b.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Salarié introuvable dans ce dossier." }, { status: 404 });
  const x = await prisma.retenueSalaire.create({ data: { cabinetId: session.cabinetId, ...b, beneficiaire: b.beneficiaire ?? null, reference: b.reference ?? null, plafondTotal: b.plafondTotal ?? null, fin: b.fin ?? null, creeParId: session.id } });
  await AuditService.log({ action: "CREATE", entity: "RETENUE_SALAIRE", entityId: x.id, newValue: b, details: `Retenue sur salaire créée : ${b.libelle}` });
  return NextResponse.json({ retenue: x }, { status: 201 });
}
