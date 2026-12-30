import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { PARAMS_VIDES } from "@/lib/payroll/parametrable";
import { PAYS_SUPPORTES } from "@/lib/payroll/engines";
import { PAYS_OHADA } from "@/lib/plateforme/couverture";
import { erreurZod } from "@/lib/cac/serveur";

// Paramètres de paie par pays saisis par le cabinet (pays sans moteur intégré).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const l = await prisma.parametresPaie.findMany({ where: { cabinetId: session.cabinetId }, orderBy: [{ pays: "asc" }, { updatedAt: "desc" }], take: 200 });
  return NextResponse.json({ integres: PAYS_SUPPORTES, pays: PAYS_OHADA.filter((p) => !(PAYS_SUPPORTES as readonly string[]).includes(p.code)), parametres: l });
}

const corps = z.object({ pays: z.string().regex(/^[A-Z]{2}$/), version: z.string().trim().min(2).max(60), copieDe: z.string().regex(/^[0-9a-f]{24}$/i).optional() });

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  if ((PAYS_SUPPORTES as readonly string[]).includes(p.data.pays)) return NextResponse.json({ error: "Ce pays dispose d'un moteur de paie intégré." }, { status: 400 });
  const source = p.data.copieDe ? await prisma.parametresPaie.findFirst({ where: { id: p.data.copieDe, cabinetId: session.cabinetId } }) : null;
  const vide = PARAMS_VIDES(p.data.pays);
  const e = await prisma.parametresPaie.create({ data: { cabinetId: session.cabinetId, pays: p.data.pays, version: p.data.version, statut: "BROUILLON", cotisations: (source?.cotisations ?? vide.cotisations) as object, bareme: (source?.bareme ?? vide.bareme) as object, options: (source?.options ?? vide.options) as object, sources: (source?.sources ?? []) as object } });
  return NextResponse.json({ id: e.id }, { status: 201 });
}
