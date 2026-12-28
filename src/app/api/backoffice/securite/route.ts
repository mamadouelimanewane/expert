import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { isolerCompteOperateur, SLUG_PLATEFORME } from "@/lib/saas/cabinet-essai";
import { requireOperateur } from "@/lib/securite/operateur";
import { comptesInactifs, controleCloisonnement, detectionsQuotidiennes } from "@/lib/securite/surveillance-plateforme";
import { journalOperateur, verifierJournalOperateur } from "@/lib/securite/journal-operateur";

// Onglet Sécurité du back-office : alertes, connexions, double authentification
// par cabinet, revue des accès, contrôle du cloisonnement, journal opérateur.
export const maxDuration = 300;
const ID = z.string().regex(/^[a-f0-9]{24}$/i);

export async function GET(req: Request) {
  const { session, denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const vue = new URL(req.url).searchParams.get("vue") ?? "synthese";
  if (vue === "journal") {
    const [lignes, verification] = await Promise.all([
      prismaSystem.journalOperateur.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
      verifierJournalOperateur(),
    ]);
    return NextResponse.json({ lignes, verification });
  }
  const depuis24 = new Date(Date.now() - 86_400_000), depuis7 = new Date(Date.now() - 7 * 86_400_000);
  const [alertes, evts24, evts7, verrous, cabinets, users, controles, inactifs] = await Promise.all([
    prismaSystem.alerteSecurite.findMany({ orderBy: [{ traiteeLe: "asc" }, { createdAt: "desc" }], take: 100 }),
    prismaSystem.evenementSecurite.groupBy({ by: ["type"], where: { createdAt: { gte: depuis24 } }, _count: { _all: true } }),
    prismaSystem.evenementSecurite.groupBy({ by: ["type"], where: { createdAt: { gte: depuis7 } }, _count: { _all: true } }),
    prismaSystem.tentativeConnexion.count({ where: { verrouJusqua: { gt: new Date() } } }),
    prismaSystem.cabinet.findMany({ where: { statut: { not: "CANCELLED" } }, select: { id: true, nom: true, raisonSociale: true, deuxFacteursObligatoire: true, ipAutorisees: true } }),
    prismaSystem.user.findMany({ where: { isActive: true, role: { not: "CLIENT" } }, select: { cabinetId: true, totpActif: true } }),
    prismaSystem.controlePlateforme.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    comptesInactifs(),
  ]);
  const nomCab = new Map(cabinets.map((c) => [c.id, c.raisonSociale || c.nom]));
  const parCab = cabinets.map((c) => {
    const u = users.filter((x) => x.cabinetId === c.id);
    return { id: c.id, nom: c.raisonSociale || c.nom, comptes: u.length, avec2fa: u.filter((x) => x.totpActif).length, obligatoire: c.deuxFacteursObligatoire, listeIp: c.ipAutorisees.length };
  }).sort((a, b) => a.avec2fa / Math.max(1, a.comptes) - b.avec2fa / Math.max(1, b.comptes));
  const compte = (g: { type: string; _count: { _all: number } }[]) => Object.fromEntries(g.map((x) => [x.type, x._count._all]));
  return NextResponse.json({
    alertes: alertes.map((a) => ({ ...a, cabinet: a.cabinetCible ? nomCab.get(a.cabinetCible) ?? null : null })),
    connexions: { h24: compte(evts24), j7: compte(evts7), verrous },
    doubleAuth: { taux: users.length ? Math.round((users.filter((u) => u.totpActif).length / users.length) * 100) : 0, parCabinet: parCab },
    controles,
    inactifs: inactifs.map((u) => ({ ...u, cabinet: u.cabinetId ? nomCab.get(u.cabinetId) ?? "—" : "—" })),
    monCompte: await (async () => {
      const moi = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { cabinetId: true, totpActif: true } });
      const cab = moi?.cabinetId ? await prismaSystem.cabinet.findUnique({ where: { id: moi.cabinetId }, select: { slug: true, nom: true } }) : null;
      return { isole: cab?.slug === SLUG_PLATEFORME, cabinet: cab?.nom ?? null, doubleAuth: moi?.totpActif === true };
    })(),
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("traiter"), id: ID }),
  z.object({ action: z.literal("detecter") }),
  z.object({ action: z.literal("cloisonnement") }),
  z.object({ action: z.literal("desactiver"), userId: ID }),
  z.object({ action: z.literal("deconnecter"), userId: ID }),
  z.object({ action: z.literal("relancer2fa"), cabinetId: ID }),
  z.object({ action: z.literal("isolerOperateur") }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data, op = session.email;
  if (b.action === "isolerOperateur") {
    const r = await isolerCompteOperateur(session.id);
    if (!r.deja) await journalOperateur(op, "OPERATEUR_ISOLE", `Compte déplacé dans le cabinet Plateforme (venait de ${r.ancien ?? "aucun cabinet"})`, r.cabinetId);
    return NextResponse.json({ ok: true, deja: r.deja, message: r.deja ? "Votre compte est déjà dans le cabinet Plateforme." : "Votre compte est maintenant dans le cabinet Plateforme. Reconnectez-vous." });
  }
  if (b.action === "traiter") {
    const a = await prismaSystem.alerteSecurite.update({ where: { id: b.id }, data: { traiteeLe: new Date(), traiteePar: op } });
    await journalOperateur(op, "ALERTE_TRAITEE", `${a.type} : ${a.message}`, a.cabinetCible);
    return NextResponse.json({ ok: true, message: "Alerte marquée comme traitée." });
  }
  if (b.action === "detecter") {
    const r = await detectionsQuotidiennes();
    return NextResponse.json({ ok: true, message: `Détections faites : ${r.alertes} nouvelle(s) alerte(s).` });
  }
  if (b.action === "cloisonnement") {
    const r = await controleCloisonnement();
    await journalOperateur(op, "CONTROLE_CLOISONNEMENT", r.resume);
    return NextResponse.json({ ok: true, message: r.resume });
  }
  if (b.action === "relancer2fa") {
    const users = await prismaSystem.user.findMany({ where: { cabinetId: b.cabinetId, isActive: true, role: { not: "CLIENT" } }, select: { id: true, role: true, totpActif: true } });
    const sans = users.filter((u) => !u.totpActif);
    const admins = users.filter((u) => u.role === "ADMIN");
    if (!sans.length) return NextResponse.json({ ok: true, message: "Tous les comptes ont déjà la double authentification." });
    await prismaSystem.notification.createMany({ data: [...new Map([...sans, ...admins].map((u) => [u.id, u])).values()].map((u) => ({ cabinetId: b.cabinetId, userId: u.id, type: "WARNING" as const, title: "Activez la double authentification", message: u.totpActif ? `${sans.length} compte(s) de votre cabinet n'ont pas activé la double authentification. Vous pouvez l'exiger dans Paramètres › Sécurité du cabinet.` : "Protégez l'accès aux dossiers de vos clients : activez la double authentification (2 minutes, avec une application sur votre téléphone).", lien: u.totpActif ? "/settings/securite-cabinet" : "/settings/double-authentification" })) });
    await journalOperateur(op, "RELANCE_2FA", `${sans.length} compte(s) relancé(s)`, b.cabinetId);
    return NextResponse.json({ ok: true, message: `Relance déposée dans les notifications (${sans.length} compte(s) sans double authentification).` });
  }
  const u = await prismaSystem.user.findUnique({ where: { id: b.userId }, select: { id: true, email: true, cabinetId: true, role: true } });
  if (!u) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  if (b.action === "deconnecter") {
    await prismaSystem.user.update({ where: { id: u.id }, data: { sessionsRevoqueesLe: new Date() } });
    await journalOperateur(op, "DECONNEXION_FORCEE", u.email, u.cabinetId);
    return NextResponse.json({ ok: true, message: `Sessions de ${u.email} fermées.` });
  }
  if (u.role === "ADMIN") {
    const autres = await prismaSystem.user.count({ where: { cabinetId: u.cabinetId, role: "ADMIN", isActive: true, id: { not: u.id } } });
    if (!autres) return NextResponse.json({ error: "C'est le seul administrateur actif du cabinet : désactivation refusée." }, { status: 409 });
  }
  await prismaSystem.user.update({ where: { id: u.id }, data: { isActive: false, sessionsRevoqueesLe: new Date() } });
  await journalOperateur(op, "COMPTE_DESACTIVE", `${u.email} (revue des accès)`, u.cabinetId);
  return NextResponse.json({ ok: true, message: `Compte ${u.email} désactivé. Le cabinet peut le réactiver dans ses utilisateurs.` });
}
