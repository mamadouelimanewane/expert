import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { indicateursPlateforme } from "@/lib/backoffice/indicateurs";
import { SLUGS_DEMO } from "@/lib/demo/jeu-demo";
import { ILLIMITE, limitesCabinet, nouvelleFin, offreDePlan, PLAN_DE_OFFRE } from "@/lib/saas/abonnement";
import { isEmailSendConfigured } from "@/lib/email-send";
import { versusConfigure } from "@/lib/paiements/versus";

// Back-office de la plateforme (opérateurs PLATEFORME_ADMINS) : synthèse, cabinets, journal, configuration.
const debutMois = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

export async function GET(req: Request) {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  const u = new URL(req.url), vue = u.searchParams.get("vue") ?? "synthese";

  if (vue === "synthese") {
    const il30j = new Date(Date.now() - 30 * 86_400_000);
    const [cabinets, paiements, encaisse30, essaisDemandes, erreurs, usage, utilisateurs, dossiers] = await Promise.all([
      prismaSystem.cabinet.findMany({ select: { slug: true, plan: true, statut: true, maxCollaborateurs: true, trialExpiresAt: true, abonnementFin: true, periodicite: true, createdAt: true } }),
      prismaSystem.paiementAbonnement.groupBy({ by: ["statut"], _count: { _all: true }, _sum: { montant: true } }),
      prismaSystem.paiementAbonnement.aggregate({ where: { statut: "PAYE", confirmeAt: { gte: il30j } }, _sum: { montant: true } }),
      prismaSystem.demandeEssai.count({ where: { OR: [{ statut: null }, { statut: "NOUVELLE" }] } }).catch(() => 0),
      prismaSystem.erreurApplication.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } }).catch(() => 0),
      prismaSystem.usageIA.aggregate({ where: { createdAt: { gte: debutMois() } }, _sum: { credits: true } }).catch(() => ({ _sum: { credits: 0 } })),
      prismaSystem.user.count({ where: { role: { not: "CLIENT" }, isActive: true } }),
      prismaSystem.client.count({ where: { isActive: true } }),
    ]);
    return NextResponse.json({
      indicateurs: indicateursPlateforme(cabinets, new Date(), (s) => !!s && SLUGS_DEMO.has(s)),
      paiements: Object.fromEntries(paiements.map((p) => [p.statut, { nombre: p._count._all, montant: p._sum.montant ?? 0 }])),
      encaisse30j: encaisse30._sum.montant ?? 0, demandesEssai: essaisDemandes, erreurs7j: erreurs, creditsIAMois: usage._sum.credits ?? 0, utilisateurs, dossiers,
      demos: cabinets.filter((c) => SLUGS_DEMO.has(c.slug)).length,
    });
  }

  if (vue === "cabinets") {
    const q = (u.searchParams.get("q") ?? "").trim();
    const cabinets = await prismaSystem.cabinet.findMany({ where: q ? { OR: [{ nom: { contains: q, mode: "insensitive" } }, { raisonSociale: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, slug: true, nom: true, raisonSociale: true, email: true, phone: true, pays: true, plan: true, statut: true, trialExpiresAt: true, abonnementFin: true, periodicite: true, maxCollaborateurs: true, ordreVerifie: true, ordreDemandeAt: true, numeroOrdre: true, createdAt: true, lastPaidAt: true } });
    const ids = cabinets.map((c) => c.id);
    const [users, clients, ia] = await Promise.all([
      prismaSystem.user.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, role: { not: "CLIENT" } }, _count: { _all: true } }),
      prismaSystem.client.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, isActive: true }, _count: { _all: true } }),
      prismaSystem.usageIA.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, createdAt: { gte: debutMois() } }, _sum: { credits: true } }).catch(() => []),
    ]);
    const n = (l: { cabinetId: string | null; _count: { _all: number } }[], id: string) => l.find((x) => x.cabinetId === id)?._count._all ?? 0;
    return NextResponse.json({ cabinets: cabinets.map((c) => ({ ...c, offre: offreDePlan(c.plan), demo: SLUGS_DEMO.has(c.slug), utilisateurs: n(users, c.id), dossiers: n(clients, c.id), creditsIAMois: (ia as { cabinetId: string | null; _sum: { credits: number | null } }[]).find((x) => x.cabinetId === c.id)?._sum.credits ?? 0, limites: limitesCabinet(c) })) });
  }

  if (vue === "journal") {
    const logs = await prismaSystem.auditLog.findMany({ where: { OR: [{ action: { startsWith: "SAAS" } }, { action: { startsWith: "DEMO" } }, { action: { startsWith: "BACKOFFICE" } }, { action: "PAYMENT_WEBHOOK" }] }, orderBy: { createdAt: "desc" }, take: 200, select: { id: true, cabinetId: true, action: true, details: true, createdAt: true } });
    const noms = new Map((await prismaSystem.cabinet.findMany({ where: { id: { in: [...new Set(logs.map((l) => l.cabinetId).filter((x): x is string => !!x))] } }, select: { id: true, nom: true } })).map((c) => [c.id, c.nom]));
    return NextResponse.json({ journal: logs.map((l) => ({ ...l, cabinet: l.cabinetId ? noms.get(l.cabinetId) ?? null : null })) });
  }

  // Configuration : présence des réglages, jamais leur valeur.
  const present = (k: string) => !!process.env[k];
  return NextResponse.json({ configuration: [
    { cle: "Paiement Versus", ok: versusConfigure(), detail: "VERSUS_BASE_URL, VERSUS_LOGIN, VERSUS_PASSWORD" },
    { cle: "Notification Versus", ok: (process.env.VERSUS_WEBHOOK_TOKEN ?? "").length >= 24, detail: "VERSUS_WEBHOOK_TOKEN (24 caractères au moins)" },
    { cle: "Adresse publique du site", ok: present("NEXT_PUBLIC_APP_URL"), detail: "NEXT_PUBLIC_APP_URL, pour le retour après paiement" },
    { cle: "Paiement en ligne ouvert", ok: process.env.TENANT_DATA_ISOLATION_READY === "true", detail: "TENANT_DATA_ISOLATION_READY=true à la bascule" },
    { cle: "Limites des offres appliquées", ok: process.env.SAAS_LIMITES_ACTIVES === "actif", detail: "SAAS_LIMITES_ACTIVES=actif à la bascule" },
    { cle: "Agents IA réservés à Gold", ok: process.env.AGENTS_RESERVES_COMPLET === "actif", detail: "AGENTS_RESERVES_COMPLET=actif à la bascule" },
    { cle: "Envoi d'e-mails", ok: isEmailSendConfigured(), detail: "SMTP_HOST, SMTP_USER, SMTP_PASSWORD : reçus et rappels d'échéance par e-mail" },
    { cle: "Émetteur des reçus", ok: present("SAAS_EMETTEUR_NOM") && present("SAAS_EMETTEUR_ADRESSE"), detail: "SAAS_EMETTEUR_NOM, SAAS_EMETTEUR_ADRESSE, SAAS_EMETTEUR_NINEA (sinon « Cabinet 360, Dakar »)" },
    { cle: "Limiteur de requêtes partagé (Upstash)", ok: present("UPSTASH_REDIS_REST_URL") && present("UPSTASH_REDIS_REST_TOKEN"), detail: "UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN : sans lui, la connexion et les formulaires sensibles sont refusés en production" },
    { cle: "IA Anthropic", ok: present("ANTHROPIC_API_KEY"), detail: "ANTHROPIC_API_KEY" },
    { cle: "Tâches planifiées", ok: present("CRON_SECRET"), detail: "CRON_SECRET" },
    { cle: "Opérateurs de la plateforme", ok: present("PLATEFORME_ADMINS"), detail: `${(process.env.PLATEFORME_ADMINS ?? "").split(",").filter((x) => x.trim()).length} adresse(s)` },
  ] });
}

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("offre"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), offre: z.enum(["GRATUIT", "PRO", "GOLD"]), mois: z.number().int().min(0).max(36).default(0), utilisateurs: z.number().int().min(1).max(500).optional() }),
  z.object({ action: z.literal("essai"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), jours: z.number().int().min(1).max(180) }),
  z.object({ action: z.literal("statut"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), statut: z.enum(["ACTIVE", "CANCELLED"]) }),
  z.object({ action: z.literal("ordre"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), verifie: z.boolean() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = action.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: b.cabinetId }, select: { id: true, nom: true, plan: true, abonnementFin: true, trialExpiresAt: true, maxCollaborateurs: true } });
  if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
  let data: Record<string, unknown> = {}, texte = "";
  if (b.action === "offre") {
    // Changement d'offre manuel (geste commercial, paiement hors ligne) : tracé au journal.
    data = { plan: PLAN_DE_OFFRE[b.offre], statut: "ACTIVE", maxDossiers: b.offre === "GRATUIT" ? 3 : ILLIMITE, ...(b.utilisateurs ? { maxCollaborateurs: b.utilisateurs } : {}), abonnementFin: b.offre === "GRATUIT" ? null : b.mois ? nouvelleFin(offreDePlan(c.plan) === b.offre ? c.abonnementFin : null, b.mois) : c.abonnementFin };
    texte = `Offre ${b.offre} attribuée par un opérateur${b.mois ? ` pour ${b.mois} mois` : ""}${b.utilisateurs ? `, ${b.utilisateurs} utilisateur(s)` : ""}`;
  } else if (b.action === "essai") {
    const depart = c.trialExpiresAt && c.trialExpiresAt.getTime() > Date.now() ? c.trialExpiresAt : new Date();
    data = { statut: "TRIAL", trialExpiresAt: new Date(depart.getTime() + b.jours * 86_400_000) };
    texte = `Essai prolongé de ${b.jours} jours`;
  } else if (b.action === "statut") {
    data = { statut: b.statut };
    texte = b.statut === "CANCELLED" ? "Cabinet suspendu" : "Cabinet réactivé";
  } else {
    data = b.verifie ? { ordreVerifie: true } : { ordreVerifie: false, ordreDemandeAt: null };
    texte = b.verifie ? "Inscription à l'Ordre vérifiée" : "Vérification de l'Ordre retirée";
  }
  await prismaSystem.cabinet.update({ where: { id: c.id }, data });
  await prismaSystem.auditLog.create({ data: { cabinetId: c.id, userId: session.id, action: "BACKOFFICE_CABINET", entity: "Cabinet", entityId: c.id, details: `${texte} — ${c.nom}` } }).catch(() => undefined);
  return NextResponse.json({ ok: true, message: texte });
}
