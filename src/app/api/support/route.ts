import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { CATEGORIES, PRIORITES, STATUTS, prevenirEquipe, prochainNumero } from "@/lib/support/tickets";

// Demandes d'assistance du cabinet (tous les comptes du cabinet voient les tickets du cabinet).
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const tickets = await prismaSystem.ticketSupport.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { updatedAt: "desc" }, take: 100 });
  return NextResponse.json({ tickets, categories: CATEGORIES, priorites: PRIORITES, statuts: STATUTS });
}

const schema = z.object({
  sujet: z.string().trim().min(5).max(150),
  categorie: z.enum(Object.keys(CATEGORIES) as [string, ...string[]]),
  priorite: z.enum(Object.keys(PRIORITES) as [string, ...string[]]).default("NORMALE"),
  texte: z.string().trim().min(10).max(8000),
  page: z.string().trim().max(200).optional(),
});

export async function POST(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Précisez un sujet (5 caractères au moins) et décrivez votre demande." }, { status: 400 });
  const ouverts = await prismaSystem.ticketSupport.count({ where: { cabinetId: session.cabinetId, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (ouverts >= 20) return NextResponse.json({ error: "Trop de demandes en 24 heures : complétez une demande existante." }, { status: 429 });
  const numero = await prochainNumero();
  const t = await prismaSystem.ticketSupport.create({ data: { cabinetId: session.cabinetId, numero, auteurId: session.id, auteurNom: session.name || session.email, sujet: p.data.sujet, categorie: p.data.categorie, priorite: p.data.priorite, page: p.data.page ?? null } });
  await prismaSystem.messageTicket.create({ data: { ticketId: t.id, cabinetId: session.cabinetId, auteur: "CLIENT", auteurNom: t.auteurNom, texte: p.data.texte } });
  await prevenirEquipe(numero, t.sujet, t.priorite, p.data.texte, true);
  return NextResponse.json({ ok: true, ticket: t, message: `Demande n° ${numero} envoyée : l'équipe vous répond ici et par e-mail.` }, { status: 201 });
}
