import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { descriptionLLM } from "@/lib/llm";
import { versusConfigure } from "@/lib/paiements/versus";
import { basePrincipale } from "@/lib/plateforme/mongo";
import { etatMaintenance } from "@/lib/plateforme/maintenance";
import { etatSauvegardes } from "@/lib/plateforme/sauvegarde";

// Onglet Plateforme : santé des services, tâches planifiées, base de données,
// volumes par cabinet, opérateurs.
export const maxDuration = 60;

type Service = { nom: string; etat: "ok" | "attention" | "panne"; detail: string };

export async function GET() {
  const { denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const services: Service[] = [];
  let statsBase: { taille: number; stockage: number; collections: number; index: number } | null = null;
  try {
    const t0 = Date.now();
    const p = await basePrincipale();
    if (!p) throw new Error("DATABASE_URL absente");
    await p.db.command({ ping: 1 });
    const ms = Date.now() - t0;
    services.push({ nom: "Base de données", etat: ms < 800 ? "ok" : "attention", detail: `répond en ${ms} ms` });
    const st = await p.db.command({ dbStats: 1 }) as { dataSize: number; storageSize: number; collections: number; indexes: number };
    statsBase = { taille: st.dataSize, stockage: st.storageSize, collections: st.collections, index: st.indexes };
  } catch (e) { services.push({ nom: "Base de données", etat: "panne", detail: e instanceof Error ? e.message : "injoignable" }); }
  const llm = descriptionLLM();
  const env = (k: string) => !!process.env[k];
  services.push(
    { nom: "Envoi d'e-mails (SMTP)", etat: isEmailSendConfigured() ? "ok" : "panne", detail: isEmailSendConfigured() ? `serveur ${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}, expéditeur ${process.env.SMTP_FROM || process.env.SMTP_USER} — utilisez « Envoyer un e-mail de test » pour vérifier` : "non configuré (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) : mot de passe oublié, invitations, alertes et relances ne partent pas" },
    { nom: "Moteur IA", etat: llm.configured ? "ok" : "panne", detail: llm.configured ? `${llm.provider} (${llm.model ?? "modèle par défaut"})` : "aucune clé configurée" },
    { nom: "Paiement Versus", etat: versusConfigure() ? "ok" : "attention", detail: versusConfigure() ? "configuré" : "non configuré : paiement en ligne fermé" },
    { nom: "Limitation de débit (Upstash)", etat: env("UPSTASH_REDIS_REST_URL") && env("UPSTASH_REDIS_REST_TOKEN") ? "ok" : "attention", detail: env("UPSTASH_REDIS_REST_URL") ? "partagée entre serveurs" : "repli en mémoire par serveur" },
    { nom: "Tâches planifiées", etat: env("CRON_SECRET") ? "ok" : "panne", detail: env("CRON_SECRET") ? "CRON_SECRET présent" : "CRON_SECRET absent : aucune tâche de nuit" },
    { nom: "Sauvegardes hors base", etat: env("BACKUP_DATABASE_URL") ? "ok" : "attention", detail: env("BACKUP_DATABASE_URL") ? "grappe séparée" : "même grappe que la base principale" },
    { nom: "Clé des sauvegardes", etat: env("BACKUP_ENCRYPTION_KEY") ? "ok" : "attention", detail: env("BACKUP_ENCRYPTION_KEY") ? "clé dédiée" : "dérivée du secret de session" },
    { nom: "Cloisonnement strict", etat: process.env.TENANT_DATA_ISOLATION_READY === "true" ? "ok" : "attention", detail: process.env.TENANT_DATA_ISOLATION_READY === "true" ? "activé" : "à activer à la bascule (TENANT_DATA_ISOLATION_READY)" },
    { nom: "Limites des offres", etat: process.env.SAAS_LIMITES_ACTIVES === "actif" ? "ok" : "attention", detail: process.env.SAAS_LIMITES_ACTIVES === "actif" ? "appliquées" : "non appliquées (SAAS_LIMITES_ACTIVES)" },
  );
  const maintenant = Date.now();
  const [taches, derniereSauvegarde, erreurs24, erreurs7, maintenance, cabinets, users, clients, docs, ecritures, tickets] = await Promise.all([
    prismaSystem.controlePlateforme.findMany({ where: { type: { in: ["TACHE_QUOTIDIENNE", "TACHE_SAUVEGARDE", "CLOISONNEMENT", "RESTAURATION"] } }, orderBy: { createdAt: "desc" }, take: 40, select: { id: true, type: true, statut: true, resume: true, createdAt: true } }),
    prismaSystem.sauvegarde.findFirst({ where: { statut: "REUSSIE" }, orderBy: { debut: "desc" }, select: { debut: true } }),
    prismaSystem.erreurApplication.count({ where: { createdAt: { gte: new Date(maintenant - 86_400_000) } } }),
    prismaSystem.erreurApplication.count({ where: { createdAt: { gte: new Date(maintenant - 7 * 86_400_000) } } }),
    etatMaintenance(prismaSystem),
    prismaSystem.cabinet.findMany({ select: { id: true, nom: true, raisonSociale: true, plan: true, statut: true } }),
    prismaSystem.user.groupBy({ by: ["cabinetId"], where: { isActive: true, role: { not: "CLIENT" } }, _count: { _all: true } }),
    prismaSystem.client.groupBy({ by: ["cabinetId"], _count: { _all: true } }),
    prismaSystem.document.groupBy({ by: ["cabinetId"], _count: { _all: true }, _sum: { fileSize: true } }),
    prismaSystem.ecritureComptable.groupBy({ by: ["cabinetId"], _count: { _all: true } }),
    prismaSystem.ticketSupport.count({ where: { statut: { in: ["OUVERT", "EN_COURS"] } } }),
  ]);
  const derniere = (t: string) => taches.find((x) => x.type === t) ?? null;
  for (const [t, nom, maxH] of [["TACHE_QUOTIDIENNE", "Tâche quotidienne", 26], ["TACHE_SAUVEGARDE", "Tâche de sauvegarde", 26]] as const) {
    const d = derniere(t);
    const age = d ? (maintenant - d.createdAt.getTime()) / 3_600_000 : null;
    services.push({ nom, etat: !d || age! > maxH ? "panne" : d.statut === "OK" ? "ok" : "attention", detail: d ? `dernière exécution il y a ${Math.round(age!)} h : ${d.resume}` : "jamais exécutée depuis la mise en place du suivi" });
  }
  const n = (g: { cabinetId: string | null; _count: { _all: number } }[], id: string) => g.find((x) => x.cabinetId === id)?._count._all ?? 0;
  const volumes = cabinets.map((c) => {
    const d = docs.find((x) => x.cabinetId === c.id);
    return { id: c.id, nom: c.raisonSociale || c.nom, plan: c.plan, statut: c.statut, utilisateurs: n(users, c.id), dossiers: n(clients, c.id), documents: d?._count._all ?? 0, octets: d?._sum.fileSize ?? 0, ecritures: n(ecritures, c.id) };
  }).sort((a, b) => b.octets + b.ecritures * 500 - (a.octets + a.ecritures * 500));
  const emails = (k: string) => (process.env[k] ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  const ops = [...emails("PLATEFORME_ADMINS").map((e) => ({ email: e, niveau: "administrateur" })), ...emails("PLATEFORME_SUPPORT").map((e) => ({ email: e, niveau: "support" }))];
  const comptes = await prismaSystem.user.findMany({ where: { email: { in: ops.map((o) => o.email) } }, select: { email: true, isActive: true, totpActif: true, lastLoginAt: true } });
  return NextResponse.json({
    services, statsBase, taches, maintenance,
    indicateurs: { erreurs24, erreurs7, ticketsOuverts: tickets, sauvegarde: etatSauvegardes(derniereSauvegarde?.debut ?? null) },
    volumes,
    operateurs: ops.map((o) => { const u = comptes.find((c) => c.email.toLowerCase() === o.email); return { ...o, compte: !!u, actif: u?.isActive ?? false, deuxFacteurs: u?.totpActif ?? false, derniereConnexion: u?.lastLoginAt ?? null }; }),
  });
}

/** E-mail de test envoyé à l'opérateur connecté, pour vérifier la configuration SMTP. */
export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const corps = (await req.json().catch(() => null)) as { action?: string } | null;
  if (corps?.action !== "testEmail") return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
  if (!isEmailSendConfigured()) return NextResponse.json({ error: "SMTP non configuré : ajoutez SMTP_HOST, SMTP_USER, SMTP_PASSWORD (et SMTP_PORT, SMTP_FROM) dans Vercel, puis redéployez." }, { status: 409 });
  try {
    const r = await sendEmail({ to: session.email, subject: "Cabinet 360 — e-mail de test", text: `Bonjour,\n\nCet e-mail confirme que l'envoi fonctionne depuis Cabinet 360 (serveur ${process.env.SMTP_HOST}). Les liens « mot de passe oublié », les invitations, les alertes et les relances partiront normalement.\n\nL'équipe Cabinet 360` });
    await journalOperateur(session.email, "TEST_SMTP", `réussi (${r.messageId})`);
    return NextResponse.json({ ok: true, message: `E-mail de test envoyé à ${session.email}. Vérifiez votre boîte de réception (et les indésirables).` });
  } catch (e) {
    const brut = e instanceof Error ? e.message : "erreur";
    const raison = /auth|535|534|credentials/i.test(brut) ? "identifiant ou clé SMTP refusés par le serveur" : /ENOTFOUND|EAI_AGAIN/i.test(brut) ? "serveur SMTP introuvable (vérifiez SMTP_HOST)" : /ETIMEDOUT|ECONNREFUSED|ECONNRESET/i.test(brut) ? "connexion impossible (vérifiez SMTP_PORT et SMTP_SECURE)" : /sender|from|550|553/i.test(brut) ? "expéditeur refusé (l'adresse SMTP_FROM doit être validée chez le fournisseur)" : brut.slice(0, 200);
    await journalOperateur(session.email, "TEST_SMTP", `échec : ${raison}`);
    return NextResponse.json({ error: `Échec de l'envoi : ${raison}.` }, { status: 502 });
  }
}
