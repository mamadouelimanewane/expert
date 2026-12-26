import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { enRetard, prevenirAuteur, statutApresMessage, CATEGORIES, PRIORITES, STATUTS } from "@/lib/support/tickets";
import { scoreNps } from "@/lib/plateforme/annonces";
import { CLE_MAINTENANCE, etatMaintenance, viderCacheMaintenance } from "@/lib/plateforme/maintenance";

// Onglet Support du back-office : tickets (support et administrateurs),
// annonces, incidents, maintenance (administrateurs), avis des cabinets.
const ID = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const u = new URL(req.url), vue = u.searchParams.get("vue") ?? "tickets";
  if (vue === "ticket") {
    const id = u.searchParams.get("id") ?? "";
    if (!ID.safeParse(id).success) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const t = await prismaSystem.ticketSupport.findUnique({ where: { id } });
    if (!t) return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    const [messages, cabinet, autres] = await Promise.all([
      prismaSystem.messageTicket.findMany({ where: { ticketId: id }, orderBy: { createdAt: "asc" } }),
      prismaSystem.cabinet.findUnique({ where: { id: t.cabinetId }, select: { id: true, nom: true, raisonSociale: true, plan: true, statut: true, pays: true } }),
      prismaSystem.ticketSupport.findMany({ where: { cabinetId: t.cabinetId, id: { not: id } }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, numero: true, sujet: true, statut: true, createdAt: true } }),
    ]);
    return NextResponse.json({ ticket: t, messages, cabinet, autres });
  }
  if (vue === "annonces") {
    const [annonces, maintenance] = await Promise.all([prismaSystem.annonce.findMany({ orderBy: { createdAt: "desc" }, take: 100 }), etatMaintenance(prismaSystem)]);
    return NextResponse.json({ annonces, maintenance });
  }
  if (vue === "avis") {
    const avis = await prismaSystem.avisClient.findMany({ orderBy: { createdAt: "desc" }, take: 500 });
    const noms = new Map((await prismaSystem.cabinet.findMany({ where: { id: { in: [...new Set(avis.map((a) => a.cabinetId))] } }, select: { id: true, nom: true, raisonSociale: true } })).map((c) => [c.id, c.raisonSociale || c.nom]));
    const il90 = new Date(Date.now() - 90 * 86_400_000);
    const tickets = await prismaSystem.ticketSupport.findMany({ where: { satisfaction: { not: null } }, select: { satisfaction: true } });
    return NextResponse.json({
      nps: scoreNps(avis.filter((a) => a.createdAt >= il90).map((a) => a.note)), npsTotal: scoreNps(avis.map((a) => a.note)),
      satisfactionSupport: tickets.length ? Math.round((tickets.reduce((s, t) => s + (t.satisfaction ?? 0), 0) / tickets.length) * 10) / 10 : null, notesSupport: tickets.length,
      avis: avis.map((a) => ({ ...a, cabinet: noms.get(a.cabinetId) ?? "—" })),
    });
  }
  const statut = u.searchParams.get("statut");
  const ouverts = ["OUVERT", "EN_COURS", "ATTENTE_CLIENT"];
  const tickets = await prismaSystem.ticketSupport.findMany({ where: statut === "tous" ? {} : statut ? { statut } : { statut: { in: ouverts } }, orderBy: { updatedAt: "desc" }, take: 300 });
  const noms = new Map((await prismaSystem.cabinet.findMany({ where: { id: { in: [...new Set(tickets.map((t) => t.cabinetId))] } }, select: { id: true, nom: true, raisonSociale: true } })).map((c) => [c.id, c.raisonSociale || c.nom]));
  const tous = await prismaSystem.ticketSupport.findMany({ where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, select: { createdAt: true, premiereReponseLe: true, resoluLe: true, statut: true } });
  const delais = tous.filter((t) => t.premiereReponseLe).map((t) => (t.premiereReponseLe!.getTime() - t.createdAt.getTime()) / 3_600_000);
  return NextResponse.json({
    tickets: tickets.map((t) => ({ ...t, cabinet: noms.get(t.cabinetId) ?? "—", enRetard: enRetard(t) })),
    stats: { ouverts: await prismaSystem.ticketSupport.count({ where: { statut: { in: ouverts } } }), crees30j: tous.length, resolus30j: tous.filter((t) => t.resoluLe).length, delaiPremiereReponseH: delais.length ? Math.round((delais.reduce((a, b) => a + b, 0) / delais.length) * 10) / 10 : null },
    categories: CATEGORIES, priorites: PRIORITES, statuts: STATUTS,
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("repondre"), id: ID, texte: z.string().trim().min(2).max(8000), interne: z.boolean().default(false) }),
  z.object({ action: z.literal("modifier"), id: ID, statut: z.enum(["OUVERT", "EN_COURS", "ATTENTE_CLIENT", "RESOLU", "FERME"]).optional(), priorite: z.enum(["NORMALE", "HAUTE", "URGENTE"]).optional(), assigneA: z.string().trim().max(200).nullable().optional() }),
  z.object({ action: z.literal("annonce"), id: ID.optional(), titre: z.string().trim().min(3).max(150), message: z.string().trim().min(3).max(2000), type: z.enum(["INFO", "NOUVEAUTE", "MAINTENANCE", "INCIDENT"]), cible: z.enum(["TOUS", "ESSAIS", "GRATUIT", "PAYANTS", "CABINET"]), cabinetCible: ID.nullable().optional(), debut: z.string().datetime().optional(), fin: z.string().datetime().nullable().optional(), active: z.boolean().default(true), publique: z.boolean().default(false), statutIncident: z.enum(["EN_COURS", "SURVEILLANCE", "RESOLU"]).nullable().optional() }),
  z.object({ action: z.literal("suivi"), id: ID, texte: z.string().trim().min(3).max(1000), statutIncident: z.enum(["EN_COURS", "SURVEILLANCE", "RESOLU"]) }),
  z.object({ action: z.literal("maintenance"), active: z.boolean(), message: z.string().trim().max(500).default(""), fin: z.string().datetime().nullable().optional() }),
]);

export async function POST(req: Request) {
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data;
  const tickets = b.action === "repondre" || b.action === "modifier";
  const { session, denied } = await requireOperateur({ lecture: tickets });
  if (denied) return denied;
  const op = session.email;
  if (b.action === "repondre") {
    const t = await prismaSystem.ticketSupport.findUnique({ where: { id: b.id } });
    if (!t) return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
    await prismaSystem.messageTicket.create({ data: { ticketId: t.id, cabinetId: t.cabinetId, auteur: "SUPPORT", auteurNom: session.name || op, texte: b.texte, interne: b.interne } });
    await prismaSystem.ticketSupport.update({ where: { id: t.id }, data: { statut: statutApresMessage(t.statut, "SUPPORT", b.interne), ...(!b.interne && !t.premiereReponseLe ? { premiereReponseLe: new Date() } : {}), ...(!t.assigneA ? { assigneA: op } : {}) } });
    if (!b.interne) await prevenirAuteur(t, b.texte);
    return NextResponse.json({ ok: true, message: b.interne ? "Note interne ajoutée (invisible pour le cabinet)." : "Réponse envoyée au cabinet." });
  }
  if (b.action === "modifier") {
    const data: Prisma.TicketSupportUpdateInput = {};
    if (b.statut) { data.statut = b.statut; if (b.statut === "RESOLU" || b.statut === "FERME") data.resoluLe = new Date(); }
    if (b.priorite) data.priorite = b.priorite;
    if (b.assigneA !== undefined) data.assigneA = b.assigneA;
    await prismaSystem.ticketSupport.update({ where: { id: b.id }, data });
    return NextResponse.json({ ok: true, message: "Ticket mis à jour." });
  }
  if (b.action === "annonce") {
    if (b.cible === "CABINET" && !b.cabinetCible) return NextResponse.json({ error: "Choisissez le cabinet visé." }, { status: 400 });
    const data = { titre: b.titre, message: b.message, type: b.type, cible: b.cible, cabinetCible: b.cible === "CABINET" ? b.cabinetCible ?? null : null, debut: b.debut ? new Date(b.debut) : new Date(), fin: b.fin ? new Date(b.fin) : null, active: b.active, publique: b.publique, statutIncident: b.type === "INCIDENT" ? b.statutIncident ?? "EN_COURS" : null };
    const a = b.id ? await prismaSystem.annonce.update({ where: { id: b.id }, data }) : await prismaSystem.annonce.create({ data: { ...data, creePar: op } });
    await journalOperateur(op, b.id ? "ANNONCE_MODIFIEE" : "ANNONCE_PUBLIEE", `${a.type} : ${a.titre} (${a.cible}${a.publique ? ", page de statut" : ""})`, a.cabinetCible);
    return NextResponse.json({ ok: true, message: b.id ? "Annonce mise à jour." : "Annonce publiée." });
  }
  if (b.action === "suivi") {
    const a = await prismaSystem.annonce.findUnique({ where: { id: b.id } });
    if (!a) return NextResponse.json({ error: "Annonce introuvable." }, { status: 404 });
    const suivi = [...(((a.suivi as unknown[]) ?? []) as object[]), { date: new Date().toISOString(), texte: b.texte, statut: b.statutIncident }];
    await prismaSystem.annonce.update({ where: { id: a.id }, data: { suivi: suivi as Prisma.InputJsonValue, statutIncident: b.statutIncident, ...(b.statutIncident === "RESOLU" ? { fin: new Date() } : {}) } });
    await journalOperateur(op, "INCIDENT_SUIVI", `${a.titre} : ${b.statutIncident} — ${b.texte}`);
    return NextResponse.json({ ok: true, message: "Suivi ajouté." });
  }
  const valeur = { active: b.active, lectureSeule: true, message: b.message, fin: b.fin ?? null };
  await prismaSystem.parametrePlateforme.upsert({ where: { cle: CLE_MAINTENANCE }, create: { cle: CLE_MAINTENANCE, valeur, updatedBy: op }, update: { valeur, updatedBy: op } });
  viderCacheMaintenance();
  await journalOperateur(op, b.active ? "MAINTENANCE_ACTIVEE" : "MAINTENANCE_LEVEE", b.message);
  return NextResponse.json({ ok: true, message: b.active ? "Maintenance activée : les cabinets passent en lecture seule (effet sous 30 secondes sur chaque serveur)." : "Maintenance levée." });
}
