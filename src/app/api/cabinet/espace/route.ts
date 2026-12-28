import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff, refusDemonstration } from "@/lib/api-auth";
import { limitesCabinet, offreDePlan, ILLIMITE } from "@/lib/saas/abonnement";
import { etatCredits } from "@/lib/ia/compteur";
import { etapesDemarrage, sectionsParRoleCabinet, sectionsValides, SECTIONS_MENU, ROLES_MENU } from "@/lib/cabinet/espace";

// Administration de l'espace du cabinet : vue d'ensemble (administrateur) et menu personnalisé (tous).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const cabinetId = session.cabinetId;
  const cab = await prismaSystem.cabinet.findUnique({ where: { id: cabinetId } });
  if (!cab) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
  const menu = { masquees: sectionsValides(cab.sectionsMasquees), parRole: sectionsParRoleCabinet(cab.sectionsParRole) };
  if (new URL(req.url).searchParams.get("menu") === "1") return NextResponse.json(menu);
  if (session.role !== "ADMIN") return NextResponse.json({ error: "Réservé à l'administrateur du cabinet." }, { status: 403 });

  const maintenant = new Date();
  const [users, dossiers, ecritures, docs, tickets, acces, activite] = await Promise.all([
    prismaSystem.user.findMany({ where: { cabinetId, role: { not: "CLIENT" } }, select: { id: true, firstName: true, lastName: true, role: true, isActive: true, totpActif: true, lastLoginAt: true } }),
    prismaSystem.client.count({ where: { cabinetId, isActive: true } }),
    prismaSystem.ecritureComptable.count({ where: { cabinetId } }),
    prismaSystem.document.aggregate({ where: { cabinetId }, _count: { _all: true }, _sum: { fileSize: true } }),
    prismaSystem.ticketSupport.count({ where: { cabinetId, statut: { in: ["OUVERT", "EN_COURS", "ATTENTE_CLIENT"] } } }),
    prismaSystem.accesSupport.findFirst({ where: { cabinetId, revoqueLe: null, fin: { gt: maintenant } }, select: { fin: true, motif: true } }),
    prismaSystem.auditLog.findMany({ where: { cabinetId }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, action: true, entity: true, details: true, userId: true, createdAt: true } }),
  ]);
  const credits = await etatCredits(cabinetId).catch(() => null);
  const l = limitesCabinet(cab, maintenant);
  const actifs = users.filter((u) => u.isActive);
  const moi = users.find((u) => u.id === session.id);
  const noms = new Map(users.map((u) => [u.id, `${u.firstName} ${u.lastName}`]));
  const payant = !!cab.abonnementFin && cab.abonnementFin > maintenant && offreDePlan(cab.plan) !== "GRATUIT";
  return NextResponse.json({
    cabinet: { nom: cab.raisonSociale || cab.nom, slug: cab.slug, pays: cab.pays, offre: l.offre, essai: l.essai, statut: cab.statut, finEssai: cab.trialExpiresAt, abonnementFin: cab.abonnementFin, periodicite: cab.periodicite, creeLe: cab.createdAt, clotureDemandeeAt: cab.clotureDemandeeAt },
    utilisation: { utilisateurs: actifs.length, limiteUtilisateurs: l.utilisateurs >= ILLIMITE ? null : l.utilisateurs, dossiers, limiteDossiers: l.dossiers >= ILLIMITE ? null : l.dossiers, ecritures, documents: docs._count._all, octets: docs._sum.fileSize ?? 0 },
    credits: credits ? { solde: credits.solde, inclus: credits.inclus, bonus: credits.bonus, consommes: credits.consommesInclus, iaDesactivee: credits.iaDesactivee } : null,
    securite: { avec2fa: actifs.filter((u) => u.totpActif).length, comptes: actifs.length, deuxFacteursObligatoire: cab.deuxFacteursObligatoire, listeIp: cab.ipAutorisees.length, accesSupport: acces },
    ticketsOuverts: tickets,
    demarrage: etapesDemarrage({
      identiteComplete: !!(cab.raisonSociale && cab.ninea && cab.adresse && cab.numeroOrdre),
      adminAvec2fa: !!moi?.totpActif, collegues: actifs.length - 1, dossiers, ecritures,
      iaReglee: !!cab.niveauIA || !!cab.consignesIA, offrePayante: payant, essai: l.essai,
    }),
    activite: activite.map((a) => ({ ...a, auteur: a.userId ? noms.get(a.userId) ?? "—" : "système" })),
    menu, sections: SECTIONS_MENU, roles: ROLES_MENU,
  });
}

const schema = z.object({
  sectionsMasquees: z.array(z.string()).max(20).optional(),
  sectionsParRole: z.record(z.enum(["EXPERT", "COLLABORATOR", "ASSISTANT"]), z.array(z.string()).max(20)).optional(),
  reinitialiserMenu: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  { const demo = refusDemonstration(session); if (demo) return demo; }
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 400 });
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const data: Prisma.CabinetUpdateInput = {};
  if (p.data.reinitialiserMenu) { data.sectionsMasquees = []; data.sectionsParRole = null; }
  else {
    if (p.data.sectionsMasquees) data.sectionsMasquees = sectionsValides(p.data.sectionsMasquees);
    if (p.data.sectionsParRole) data.sectionsParRole = Object.fromEntries(Object.entries(p.data.sectionsParRole).map(([r, l]) => [r, sectionsValides(l)]));
  }
  await prismaSystem.cabinet.update({ where: { id: session.cabinetId }, data });
  await prismaSystem.auditLog.create({ data: { cabinetId: session.cabinetId, userId: session.id, action: "ESPACE_MENU", entity: "Cabinet", entityId: session.cabinetId, details: p.data.reinitialiserMenu ? "Menu remis par défaut" : `Menu personnalisé : ${(data.sectionsMasquees as string[] | undefined)?.length ?? "sections inchangées"} section(s) masquée(s)` } }).catch(() => undefined);
  return NextResponse.json({ ok: true, message: "Menu du cabinet enregistré : il s'applique à la prochaine ouverture de page." });
}
