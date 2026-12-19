import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { evaluerGouvernance, estTypeEntite, PROGRAMME_CAC_PUBLIC, SOURCE_LOI } from "@/lib/public/gouvernance";

// Fiche de gouvernance d'une entité publique, réunions des organes et grille de conformité.
export async function GET(req: Request) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear();
  if (!clientId) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { secteurPublic: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  if (!estTypeEntite(client.secteurPublic)) return NextResponse.json({ error: "Indiquez d'abord la catégorie d'entité publique de ce client." }, { status: 400 });
  const [fiche, reunions] = await Promise.all([
    prisma.gouvernancePublique.findFirst({ where: { clientId } }),
    prisma.reunionGouvernance.findMany({ where: { clientId }, orderBy: { date: "desc" }, take: 200 }),
  ]);
  return NextResponse.json({ fiche, reunions, evaluation: evaluerGouvernance(fiche, client.secteurPublic, reunions, exercice), programmeCac: PROGRAMME_CAC_PUBLIC, source: SOURCE_LOI });
}

const schema = z.object({
  clientId: z.string().min(1),
  statutsConformes: z.boolean(), dateMiseConformite: z.string().nullable().optional(), organeDeliberant: z.boolean(),
  administrateursIndependants: z.number().int().min(0).max(50), representantsSalaries: z.number().int().min(0).max(50),
  comiteAudit: z.boolean(), comiteRemuneration: z.boolean(), commissaireAuxComptes: z.string().trim().max(200).nullable().optional(),
  controleInterne: z.boolean(), controleGestion: z.boolean(), auditInterne: z.boolean(), contratPerformance: z.boolean(),
  notes: z.string().max(4000).nullable().optional(),
});

export async function PUT(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { clientId, dateMiseConformite, ...rest } = p.data;
  const client = await prisma.client.findFirst({ where: { id: clientId }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  const data = { ...rest, dateMiseConformite: dateMiseConformite ? new Date(dateMiseConformite) : null };
  const existante = await prisma.gouvernancePublique.findFirst({ where: { clientId }, select: { id: true } });
  const fiche = existante
    ? await prisma.gouvernancePublique.update({ where: { id: existante.id }, data })
    : await prisma.gouvernancePublique.create({ data: { ...data, clientId, cabinetId: session.cabinetId } });
  return NextResponse.json({ fiche });
}
