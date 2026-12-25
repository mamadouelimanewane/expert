import { NextResponse } from "next/server";
import { verrouModulePro } from "@/lib/saas/abonnement-serveur";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID, zId } from "@/lib/compta/ids";
import { resultatParSection } from "@/lib/compta/analytique";

// Sections analytiques d'un dossier et résultat par section (écritures validées de l'exercice).
export async function GET(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId || !OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis ou invalide." }, { status: 400 });
  const sections = await prisma.sectionAnalytique.findMany({ where: { clientId }, orderBy: [{ axe: "asc" }, { code: "asc" }] });
  const exercice = Number(u.searchParams.get("exercice"));
  const axe = u.searchParams.get("axe");
  if (!exercice || !axe) return NextResponse.json({ sections });
  const lignes = await prisma.ligneEcriture.findMany({ where: { clientId, exercice, validee: true, compte: { gte: "6", lt: "8" } }, select: { compte: true, debit: true, credit: true, date: true, ventilation: true }, take: 200000 });
  return NextResponse.json({ sections, rapport: resultatParSection(lignes, sections, axe) });
}

const schema = z.object({ clientId: zId, axe: z.string().trim().min(1).max(30).transform((s) => s.toUpperCase().replace(/\s+/g, "_")), code: z.string().trim().min(1).max(20), libelle: z.string().trim().min(1).max(100) });

export async function POST(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { session, denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  if (!(await prisma.client.findFirst({ where: { id: p.data.clientId }, select: { id: true } }))) return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  try { return NextResponse.json({ section: await prisma.sectionAnalytique.create({ data: { ...p.data, cabinetId: session.cabinetId } }) }, { status: 201 }); }
  catch { return NextResponse.json({ error: "Ce code existe déjà sur cet axe." }, { status: 409 }); }
}

export async function PATCH(req: Request) {
  { const verrou = await verrouModulePro(req); if (verrou) return verrou; }
  const { denied } = await requireStaff(["ADMIN", "EXPERT", "COLLABORATOR"]);
  if (denied) return denied;
  const p = z.object({ id: zId, actif: z.boolean().optional(), libelle: z.string().trim().min(1).max(100).optional() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const { id, ...data } = p.data;
  const r = await prisma.sectionAnalytique.updateMany({ where: { id }, data });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Section introuvable." }, { status: 404 });
}
