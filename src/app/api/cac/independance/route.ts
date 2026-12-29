import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { declarationComplete, liensDeclares, menacesIndependance, QUESTIONS_INDEPENDANCE, type ReponsesIndependance } from "@/lib/cac/independance";
import { clientsSousMandat, erreurZod } from "@/lib/cac/serveur";

// GET : ma déclaration de l'année ; pour un expert ou un administrateur, l'état des déclarations et les menaces détectées.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const annee = new Date().getFullYear();
  const mienne = await prisma.declarationIndependance.findFirst({ where: { cabinetId: session.cabinetId, userId: session.id, annee }, orderBy: { updatedAt: "desc" } });
  const base = { annee, questions: QUESTIONS_INDEPENDANCE, mienne };
  if (session.role !== "ADMIN" && session.role !== "EXPERT") return NextResponse.json(base);
  const [membres, declarations, mandats, missions, factures] = await Promise.all([
    prismaSystem.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true, role: { in: ["ADMIN", "EXPERT", "COLLABORATOR"] } }, select: { id: true, firstName: true, lastName: true, email: true, role: true }, take: 500 }),
    prisma.declarationIndependance.findMany({ where: { cabinetId: session.cabinetId, annee }, select: { userId: true, signeeLe: true, reponses: true } }),
    clientsSousMandat(session.cabinetId),
    prisma.mission.findMany({ where: { cabinetId: session.cabinetId, status: { not: "CANCELLED" } }, select: { clientId: true, type: true, status: true }, take: 10000 }),
    prisma.invoice.findMany({ where: { cabinetId: session.cabinetId, status: { not: "CANCELLED" }, issueDate: { gte: new Date(Date.UTC(annee - 1, 0, 1)) } }, select: { clientId: true, subtotal: true }, take: 20000 }),
  ]);
  const parClient: Record<string, number> = {};
  let total = 0;
  for (const f of factures) { parClient[f.clientId] = (parClient[f.clientId] ?? 0) + (f.subtotal || 0); total += f.subtotal || 0; }
  const decl = new Map(declarations.map((d) => [d.userId, d]));
  return NextResponse.json({
    ...base,
    membres: membres.map((m) => { const d = decl.get(m.id); return { id: m.id, nom: [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email, role: m.role, signeeLe: d?.signeeLe ?? null, liens: d ? liensDeclares(d.reponses as ReponsesIndependance).length : 0 }; }),
    menaces: menacesIndependance({ mandats, missions: missions.map((x) => ({ ...x, type: String(x.type), status: String(x.status) })), honorairesParClient: parClient, honorairesTotal: total, exerciceCourant: annee }),
  });
}

const corps = z.object({ reponses: z.record(z.string().max(40), z.object({ reponse: z.enum(["OUI", "NON"]), precision: z.string().max(2000).optional() })) });

// POST : signe (ou met à jour) ma déclaration de l'année.
export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = corps.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: erreurZod(p.error) }, { status: 400 });
  const reponses = Object.fromEntries(Object.entries(p.data.reponses).filter(([k]) => QUESTIONS_INDEPENDANCE.some((q) => q.cle === k)));
  if (!declarationComplete(reponses)) return NextResponse.json({ error: "Répondez à chaque question et précisez chaque réponse « oui »." }, { status: 400 });
  const annee = new Date().getFullYear();
  const existe = await prisma.declarationIndependance.findFirst({ where: { cabinetId: session.cabinetId, userId: session.id, annee }, select: { id: true } });
  if (existe) await prisma.declarationIndependance.updateMany({ where: { id: existe.id, cabinetId: session.cabinetId }, data: { reponses, signeeLe: new Date() } });
  else await prisma.declarationIndependance.create({ data: { cabinetId: session.cabinetId, userId: session.id, annee, reponses, signeeLe: new Date() } });
  return NextResponse.json({ ok: true });
}
