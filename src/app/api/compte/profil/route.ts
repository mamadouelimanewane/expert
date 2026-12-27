import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { preferencesEmails, TYPES_EMAILS } from "@/lib/cabinet/espace";

// Mon compte : identité, téléphone, préférences d'e-mails, messages d'information du cabinet.
export async function GET() {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { firstName: true, lastName: true, email: true, phone: true, role: true, totpActif: true, lastLoginAt: true, createdAt: true, preferencesEmails: true, motDePasseChangeLe: true, cabinetId: true } });
  if (!u) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  const cab = u.cabinetId ? await prismaSystem.cabinet.findUnique({ where: { id: u.cabinetId }, select: { marketingDesinscritLe: true } }) : null;
  return NextResponse.json({ ...u, preferencesEmails: preferencesEmails(u.preferencesEmails), types: TYPES_EMAILS, informations: !cab?.marketingDesinscritLe, estAdmin: u.role === "ADMIN" });
}

const schema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(30).regex(/^[+\d\s().-]*$/).nullable().optional(),
  preferencesEmails: z.object({ assistance: z.boolean(), abonnement: z.boolean(), securite: z.boolean() }).partial().optional(),
  informations: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Vérifiez les champs." }, { status: 400 });
  const actuel = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { preferencesEmails: true } });
  const { informations, preferencesEmails: prefs, ...identite } = p.data;
  await prismaSystem.user.update({ where: { id: session.id }, data: { ...identite, ...(prefs ? { preferencesEmails: { ...preferencesEmails(actuel?.preferencesEmails), ...prefs } } : {}) } });
  // Messages d'information de Cabinet 360 : réglage du cabinet, réservé à l'administrateur.
  if (informations !== undefined && session.role === "ADMIN" && session.cabinetId) {
    await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data: { marketingDesinscritLe: informations ? null : new Date() } });
  }
  return NextResponse.json({ ok: true, message: "Enregistré." });
}
