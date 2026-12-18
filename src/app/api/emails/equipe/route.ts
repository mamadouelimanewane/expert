import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { parseBody } from "@/lib/validation";
import { isEmailSyncConfigured, syncInbox } from "@/lib/email-sync";
import { trierEmails } from "@/lib/messagerie/boite-equipe";
import { CATEGORIES } from "@/lib/messagerie/tri-email";

// Boîte mail de l'équipe : e-mails rattachés aux dossiers, triés, attribués et
// suivis (à traiter, en cours, traité).

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const filtre = u.searchParams.get("filtre") ?? "a-traiter";
  const where: Record<string, unknown> = { cabinetId: session.cabinetId, type: "email" };
  if (filtre === "a-traiter") where.statut = { not: "TRAITE" };
  if (filtre === "moi") { where.assigneAId = session.id; where.statut = { not: "TRAITE" }; }
  if (filtre === "urgents") { where.urgence = true; where.statut = { not: "TRAITE" }; }
  if (filtre === "sans-dossier") where.clientId = null;
  const [emails, clients, equipe] = await Promise.all([
    prisma.communication.findMany({ where, orderBy: { date: "desc" }, take: 200 }),
    prisma.client.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true }, take: 2000 }),
    prisma.user.findMany({ where: { cabinetId: session.cabinetId, isActive: true }, select: { id: true, firstName: true, lastName: true } }),
  ]);
  return NextResponse.json({
    imapConfigure: isEmailSyncConfigured(),
    entrantConfigure: !!process.env.EMAIL_ENTRANT_TOKEN,
    categories: CATEGORIES,
    emails,
    clients: clients.map((c) => ({ id: c.id, nom: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") })),
    equipe: equipe.map((u) => ({ id: u.id, nom: [u.firstName, u.lastName].filter(Boolean).join(" ") })),
    moi: session.id,
  });
}

export async function POST() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  let synchro: { synced: number; skipped: number } | null = null;
  if (isEmailSyncConfigured()) {
    try { synchro = await syncInbox(50); } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Synchronisation impossible." }, { status: 502 }); }
  }
  const tri = await trierEmails(session.cabinetId!);
  return NextResponse.json({ synchro, ...tri });
}

const maj = z.object({
  id: objectId,
  statut: z.enum(["A_TRAITER", "EN_COURS", "TRAITE"]).optional(),
  assigneAId: objectId.nullable().optional(),
  clientId: objectId.nullable().optional(),
  categorie: z.enum(Object.keys(CATEGORIES) as [string, ...string[]]).optional(),
  read: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const { data, invalid } = await parseBody(req, maj);
  if (invalid) return invalid;
  if (data.assigneAId && !(await prisma.user.findFirst({ where: { id: data.assigneAId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Collaborateur inconnu." }, { status: 400 });
  if (data.clientId && !(await prisma.client.findFirst({ where: { id: data.clientId, cabinetId: session.cabinetId }, select: { id: true } }))) return NextResponse.json({ error: "Dossier inconnu." }, { status: 400 });
  const { id, ...champs } = data;
  const r = await prisma.communication.updateMany({
    where: { id, cabinetId: session.cabinetId, type: "email" },
    data: { ...champs, ...(data.statut === "TRAITE" ? { traiteAt: new Date(), read: true } : {}), ...(data.statut === "EN_COURS" && data.assigneAId === undefined ? { assigneAId: session.id } : {}) },
  });
  return r.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Message introuvable." }, { status: 404 });
}
