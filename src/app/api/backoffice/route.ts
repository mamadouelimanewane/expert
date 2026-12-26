import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { indicateursPlateforme } from "@/lib/backoffice/indicateurs";
import { SLUGS_DEMO } from "@/lib/demo/jeu-demo";
import { ILLIMITE, limitesCabinet, nouvelleFin, offreDePlan, PLAN_DE_OFFRE } from "@/lib/saas/abonnement";
import { isEmailSendConfigured } from "@/lib/email-send";
import { versusConfigure } from "@/lib/paiements/versus";
import { supprimerCabinet, suppressionPossible } from "@/lib/saas/cloture";
import { journalOperateur } from "@/lib/securite/journal-operateur";

// Back-office de la plateforme (opérateurs PLATEFORME_ADMINS) : synthèse, cabinets, journal, configuration.
const debutMois = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

export async function GET(req: Request) {
  const { session, denied } = await requireOperateur({ lecture: true });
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
    const cabinets = await prismaSystem.cabinet.findMany({ where: q ? { OR: [{ nom: { contains: q, mode: "insensitive" } }, { raisonSociale: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, slug: true, nom: true, raisonSociale: true, email: true, phone: true, pays: true, plan: true, statut: true, trialExpiresAt: true, abonnementFin: true, periodicite: true, maxCollaborateurs: true, ordreVerifie: true, ordreDemandeAt: true, numeroOrdre: true, createdAt: true, lastPaidAt: true, clotureDemandeeAt: true, clotureMotif: true, clotureLe: true } });
    const ids = cabinets.map((c) => c.id);
    const [users, clients, ia] = await Promise.all([
      prismaSystem.user.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, role: { not: "CLIENT" } }, _count: { _all: true } }),
      prismaSystem.client.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, isActive: true }, _count: { _all: true } }),
      prismaSystem.usageIA.groupBy({ by: ["cabinetId"], where: { cabinetId: { in: ids }, createdAt: { gte: debutMois() } }, _sum: { credits: true } }).catch(() => []),
    ]);
    const n = (l: { cabinetId: string | null; _count: { _all: number } }[], id: string) => l.find((x) => x.cabinetId === id)?._count._all ?? 0;
    return NextResponse.json({ cabinets: cabinets.map((c) => ({ ...c, offre: offreDePlan(c.plan), demo: SLUGS_DEMO.has(c.slug), utilisateurs: n(users, c.id), dossiers: n(clients, c.id), creditsIAMois: (ia as { cabinetId: string | null; _sum: { credits: number | null } }[]).find((x) => x.cabinetId === c.id)?._sum.credits ?? 0, limites: limitesCabinet(c) })) });
  }

  // Fiche d'un cabinet : offre, utilisateurs, paiements, consommation IA sur 6 mois, journal.
  if (vue === "fiche") {
    const id = u.searchParams.get("id") ?? "";
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
    const c = await prismaSystem.cabinet.findUnique({ where: { id } });
    if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
    const il6mois = new Date(Date.now() - 183 * 86_400_000);
    const [utilisateurs, paiements, journal, ia, dossiers, demandeEssai] = await Promise.all([
      prismaSystem.user.findMany({ where: { cabinetId: id }, orderBy: { createdAt: "asc" }, select: { id: true, firstName: true, lastName: true, email: true, role: true, isActive: true, lastLoginAt: true, totpActif: true, createdAt: true } }),
      prismaSystem.paiementAbonnement.findMany({ where: { cabinetId: id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, offre: true, periodicite: true, utilisateurs: true, montant: true, statut: true, numeroRecu: true, modeReglement: true, createdAt: true, confirmeAt: true, periodeFin: true, annuleMotif: true } }),
      prismaSystem.auditLog.findMany({ where: { cabinetId: id, OR: [{ action: { startsWith: "SAAS" } }, { action: { startsWith: "BACKOFFICE" } }, { action: "PAYMENT_WEBHOOK" }] }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, action: true, details: true, createdAt: true } }),
      prismaSystem.usageIA.findMany({ where: { cabinetId: id, createdAt: { gte: il6mois } }, select: { credits: true, createdAt: true } }).catch(() => [] as { credits: number; createdAt: Date }[]),
      prismaSystem.client.count({ where: { cabinetId: id, isActive: true } }),
      prismaSystem.demandeEssai.findFirst({ where: { cabinetConvertiId: id }, select: { name: true, email: true, createdAt: true, message: true } }).catch(() => null),
    ]);
    // Vue de diagnostic : seulement si le cabinet a accordé un accès du support en cours.
    const acces = await prismaSystem.accesSupport.findFirst({ where: { cabinetId: id, revoqueLe: null, fin: { gt: new Date() } }, orderBy: { debut: "desc" } });
    let diagnostic: unknown = null;
    if (acces) {
      const [clients, ecritures, documents, bulletins] = await Promise.all([
        prismaSystem.client.findMany({ where: { cabinetId: id }, select: { id: true, companyName: true, firstName: true, lastName: true, isActive: true }, orderBy: { companyName: "asc" }, take: 200 }),
        prismaSystem.ecritureComptable.groupBy({ by: ["clientId", "statut"], where: { cabinetId: id }, _count: { _all: true }, _max: { date: true } }),
        prismaSystem.document.count({ where: { cabinetId: id } }),
        prismaSystem.payslip.count({ where: { cabinetId: id } }),
      ]);
      diagnostic = {
        fin: acces.fin, motif: acces.motif, documents, bulletins,
        dossiers: clients.map((cl) => { const e = ecritures.filter((x) => x.clientId === cl.id); return { nom: cl.companyName || `${cl.firstName ?? ""} ${cl.lastName ?? ""}`.trim() || "—", actif: cl.isActive, brouillons: e.find((x) => x.statut === "BROUILLON")?._count._all ?? 0, validees: e.find((x) => x.statut === "VALIDEE")?._count._all ?? 0, derniere: e.reduce<Date | null>((m, x) => (x._max.date && (!m || x._max.date > m) ? x._max.date : m), null) }; }),
      };
      await prismaSystem.accesSupport.update({ where: { id: acces.id }, data: { utiliseLe: new Date() } });
      await journalOperateur(session.email, "SUPPORT_CONSULTATION", `Vue de diagnostic (accès accordé jusqu'au ${acces.fin.toISOString()})`, id);
      if (!acces.utiliseLe) {
        await prismaSystem.evenementSecurite.create({ data: { type: "SUPPORT_CONSULTE", adresse: "support Cabinet 360", cabinetId: id } }).catch(() => undefined);
        const admins = utilisateurs.filter((x) => x.role === "ADMIN" && x.isActive);
        if (admins.length) await prismaSystem.notification.createMany({ data: admins.map((a) => ({ cabinetId: id, userId: a.id, type: "INFO" as const, title: "Le support a consulté votre cabinet", message: `Consultation en lecture seule dans le cadre de l'accès accordé (« ${acces.motif} »).`, lien: "/settings/securite-cabinet" })) }).catch(() => undefined);
      }
    }
    const parMois: Record<string, number> = {};
    for (const x of ia) { const m = x.createdAt.toISOString().slice(0, 7); parMois[m] = (parMois[m] ?? 0) + (x.credits ?? 0); }
    return NextResponse.json({ cabinet: { ...c, offre: offreDePlan(c.plan), limites: limitesCabinet(c), demo: SLUGS_DEMO.has(c.slug) }, utilisateurs, paiements, journal, iaParMois: parMois, dossiers, demandeEssai, suppression: suppressionPossible(c), diagnostic, accesSupport: !!acces });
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
  z.object({ action: z.literal("cloturer"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i) }),
  z.object({ action: z.literal("rouvrir"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i) }),
  z.object({ action: z.literal("supprimer"), cabinetId: z.string().regex(/^[a-f0-9]{24}$/i), confirmation: z.string().trim() }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = action.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const c = await prismaSystem.cabinet.findUnique({ where: { id: b.cabinetId }, select: { id: true, nom: true, slug: true, plan: true, statut: true, abonnementFin: true, trialExpiresAt: true, maxCollaborateurs: true, clotureLe: true } });
  if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
  if (b.action === "supprimer") {
    const sp = suppressionPossible(c);
    if (!sp.possible) return NextResponse.json({ error: sp.raison }, { status: 409 });
    if (b.confirmation !== c.slug) return NextResponse.json({ error: "Pour confirmer, saisissez exactement l'identifiant du cabinet." }, { status: 400 });
    if (SLUGS_DEMO.has(c.slug)) return NextResponse.json({ error: "Les cabinets de démonstration se gèrent depuis l'onglet Démonstrations." }, { status: 409 });
    const bilan = await supprimerCabinet(c.id);
    await journalOperateur(session.email, "SUPPRESSION_CABINET", `${c.nom} (${c.slug})`, c.id);
    await prismaSystem.auditLog.create({ data: { cabinetId: c.id, userId: session.id, action: "BACKOFFICE_SUPPRESSION", entity: "Cabinet", entityId: c.id, details: `Cabinet ${c.nom} supprimé définitivement : ${Object.entries(bilan).map(([k, v]) => `${k} ${v}`).join(", ")}` } }).catch(() => undefined);
    return NextResponse.json({ ok: true, message: "Cabinet et données supprimés définitivement (reçus et journal conservés)." });
  }
  let data: Record<string, unknown> = {}, texte = "";
  if (b.action === "offre") {
    // Changement d'offre manuel (geste commercial, paiement hors ligne) : tracé au journal.
    data = { plan: PLAN_DE_OFFRE[b.offre], statut: "ACTIVE", maxDossiers: b.offre === "GRATUIT" ? 3 : ILLIMITE, ...(b.utilisateurs ? { maxCollaborateurs: b.utilisateurs } : {}), abonnementFin: b.offre === "GRATUIT" ? null : b.mois ? nouvelleFin(offreDePlan(c.plan) === b.offre ? c.abonnementFin : null, b.mois) : c.abonnementFin };
    texte = `Offre ${b.offre} attribuée par un opérateur${b.mois ? ` pour ${b.mois} mois` : ""}${b.utilisateurs ? `, ${b.utilisateurs} utilisateur(s)` : ""}`;
  } else if (b.action === "essai") {
    const depart = c.trialExpiresAt && c.trialExpiresAt.getTime() > Date.now() ? c.trialExpiresAt : new Date();
    data = { statut: "TRIAL", trialExpiresAt: new Date(depart.getTime() + b.jours * 86_400_000) };
    texte = `Essai prolongé de ${b.jours} jours`;
  } else if (b.action === "cloturer") {
    data = { statut: "CANCELLED", clotureLe: new Date() };
    texte = "Cabinet clôturé : accès coupé, données conservées avant suppression";
  } else if (b.action === "rouvrir") {
    data = { statut: "ACTIVE", clotureLe: null, clotureDemandeeAt: null, clotureMotif: null };
    texte = "Clôture annulée : cabinet rouvert";
  } else if (b.action === "statut") {
    data = { statut: b.statut };
    texte = b.statut === "CANCELLED" ? "Cabinet suspendu" : "Cabinet réactivé";
  } else {
    data = b.verifie ? { ordreVerifie: true } : { ordreVerifie: false, ordreDemandeAt: null };
    texte = b.verifie ? "Inscription à l'Ordre vérifiée" : "Vérification de l'Ordre retirée";
  }
  await prismaSystem.cabinet.update({ where: { id: c.id }, data });
  await journalOperateur(session.email, `CABINET_${b.action.toUpperCase()}`, `${texte} — ${c.nom}`, c.id);
  await prismaSystem.auditLog.create({ data: { cabinetId: c.id, userId: session.id, action: "BACKOFFICE_CABINET", entity: "Cabinet", entityId: c.id, details: `${texte} — ${c.nom}` } }).catch(() => undefined);
  return NextResponse.json({ ok: true, message: texte });
}
