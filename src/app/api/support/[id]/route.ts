import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { prevenirEquipe, statutApresMessage } from "@/lib/support/tickets";

// Un ticket du cabinet : fil des échanges (sans les notes internes), réponse, fermeture, satisfaction.
async function charger(id: string, cabinetId: string) {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  return prismaSystem.ticketSupport.findFirst({ where: { id, cabinetId } });
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const t = session.cabinetId ? await charger((await params).id, session.cabinetId) : null;
  if (!t) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  const messages = await prismaSystem.messageTicket.findMany({ where: { ticketId: t.id, cabinetId: t.cabinetId, interne: false }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ ticket: t, messages });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("repondre"), texte: z.string().trim().min(2).max(8000) }),
  z.object({ action: z.literal("fermer") }),
  z.object({ action: z.literal("noter"), note: z.number().int().min(1).max(5) }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const t = session.cabinetId ? await charger((await params).id, session.cabinetId) : null;
  if (!t) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  if (p.data.action === "repondre") {
    await prismaSystem.messageTicket.create({ data: { ticketId: t.id, cabinetId: t.cabinetId, auteur: "CLIENT", auteurNom: session.name || session.email, texte: p.data.texte } });
    await prismaSystem.ticketSupport.update({ where: { id: t.id }, data: { statut: statutApresMessage(t.statut, "CLIENT", false), resoluLe: null } });
    await prevenirEquipe(t.numero, t.sujet, t.priorite, p.data.texte, false);
    return NextResponse.json({ ok: true, message: "Message envoyé." });
  }
  if (p.data.action === "fermer") {
    await prismaSystem.ticketSupport.update({ where: { id: t.id }, data: { statut: "FERME", resoluLe: t.resoluLe ?? new Date() } });
    return NextResponse.json({ ok: true, message: "Demande fermée." });
  }
  await prismaSystem.ticketSupport.update({ where: { id: t.id }, data: { satisfaction: p.data.note } });
  return NextResponse.json({ ok: true, message: "Merci pour votre retour." });
}
