import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { entreeIpValide, ipAutorisee, ipDeRequete } from "@/lib/securite/ip";
import { journaliser } from "@/lib/securite/connexion";

// Réglages de sécurité du cabinet (administrateur) : adresses IP autorisées,
// double authentification obligatoire, accès du support, déconnexion forcée.

const HEURES_SUPPORT = [1, 2, 4, 24] as const;

async function contexte() {
  const { session, denied } = await requireStaff();
  if (denied) return { denied };
  if (session.role !== "ADMIN" || !session.cabinetId) return { denied: NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 }) };
  return { session: session as typeof session & { cabinetId: string } };
}

export async function GET() {
  const c = await contexte();
  if (c.denied) return c.denied;
  const ip = ipDeRequete(await headers());
  const [cabinet, acces] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: c.session.cabinetId }, select: { ipAutorisees: true, deuxFacteursObligatoire: true } }),
    prismaSystem.accesSupport.findMany({ where: { cabinetId: c.session.cabinetId }, orderBy: { debut: "desc" }, take: 20 }),
  ]);
  const maintenant = Date.now();
  return NextResponse.json({
    ipAutorisees: cabinet?.ipAutorisees ?? [], deuxFacteursObligatoire: cabinet?.deuxFacteursObligatoire ?? false, monIp: ip,
    acces: acces.map((a) => ({ ...a, actif: !a.revoqueLe && a.fin.getTime() > maintenant })), heures: HEURES_SUPPORT,
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ip"), liste: z.array(z.string().trim().max(60)).max(50) }),
  z.object({ action: z.literal("deuxFacteurs"), obligatoire: z.boolean() }),
  z.object({ action: z.literal("accorderSupport"), heures: z.number().int(), motif: z.string().trim().min(5).max(500) }),
  z.object({ action: z.literal("revoquerSupport"), id: z.string().regex(/^[a-f0-9]{24}$/i) }),
  z.object({ action: z.literal("deconnecterTous") }),
]);

export async function POST(req: Request) {
  const c = await contexte();
  if (c.denied) return c.denied;
  { const demo = refusDemonstration(c.session); if (demo) return demo; }
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data, cabinetId = c.session.cabinetId;
  const ip = ipDeRequete(await headers());
  if (b.action === "ip") {
    const liste = [...new Set(b.liste.filter(Boolean))];
    const invalides = liste.filter((e) => !entreeIpValide(e));
    if (invalides.length) return NextResponse.json({ error: `Adresse(s) invalide(s) : ${invalides.join(", ")}.` }, { status: 400 });
    // Garde-fou : l'administrateur ne doit pas se couper lui-même l'accès.
    if (liste.length && !ipAutorisee(liste, ip)) return NextResponse.json({ error: `Votre adresse actuelle (${ip ?? "inconnue"}) n'est pas dans la liste : ajoutez-la, sinon vous perdriez l'accès.` }, { status: 409 });
    await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { ipAutorisees: liste } });
    await journaliser(liste.length ? "IP_LISTE_MODIFIEE" : "IP_LISTE_RETIREE", c.session.email, { cabinetId, userId: c.session.id, ip });
    return NextResponse.json({ ok: true, message: liste.length ? `Accès limité à ${liste.length} adresse(s) ou plage(s).` : "Toutes les adresses sont de nouveau autorisées." });
  }
  if (b.action === "deuxFacteurs") {
    await prismaSystem.cabinet.update({ where: { id: cabinetId }, data: { deuxFacteursObligatoire: b.obligatoire } });
    await journaliser(b.obligatoire ? "2FA_OBLIGATOIRE" : "2FA_FACULTATIVE", c.session.email, { cabinetId, userId: c.session.id, ip });
    return NextResponse.json({ ok: true, message: b.obligatoire ? "Double authentification obligatoire pour tous les comptes du cabinet : chacun devra l'activer à sa prochaine connexion." : "Double authentification obligatoire pour l'administrateur seulement." });
  }
  if (b.action === "accorderSupport") {
    if (!(HEURES_SUPPORT as readonly number[]).includes(b.heures)) return NextResponse.json({ error: "Durée non proposée." }, { status: 400 });
    await prismaSystem.accesSupport.updateMany({ where: { cabinetId, revoqueLe: null, fin: { gt: new Date() } }, data: { revoqueLe: new Date() } });
    await prismaSystem.accesSupport.create({ data: { cabinetId, accordeParId: c.session.id, motif: b.motif, lectureSeule: true, fin: new Date(Date.now() + b.heures * 3_600_000) } });
    await journaliser("SUPPORT_ACCORDE", c.session.email, { cabinetId, userId: c.session.id, ip });
    return NextResponse.json({ ok: true, message: `Accès du support accordé pour ${b.heures} h, en lecture seule. Vous pouvez le retirer à tout moment.` });
  }
  if (b.action === "revoquerSupport") {
    const r = await prismaSystem.accesSupport.updateMany({ where: { id: b.id, cabinetId, revoqueLe: null }, data: { revoqueLe: new Date() } });
    if (r.count) await journaliser("SUPPORT_RETIRE", c.session.email, { cabinetId, userId: c.session.id, ip });
    return NextResponse.json({ ok: true, message: "Accès du support retiré." });
  }
  // Déconnexion de tous les comptes du cabinet, sauf la session en cours qui se reconnectera.
  await prismaSystem.user.updateMany({ where: { cabinetId, id: { not: c.session.id } }, data: { sessionsRevoqueesLe: new Date() } });
  await journaliser("DECONNEXION_FORCEE", c.session.email, { cabinetId, userId: c.session.id, ip });
  return NextResponse.json({ ok: true, message: "Tous les autres comptes du cabinet sont déconnectés." });
}
