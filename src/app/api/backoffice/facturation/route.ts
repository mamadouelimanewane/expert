import { NextResponse } from "next/server";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { journalOperateur } from "@/lib/securite/journal-operateur";
import { codeValide, normaliserCode } from "@/lib/saas/promo";
import { isEmailSendConfigured, sendEmail } from "@/lib/email-send";
import { SLUGS_DEMO } from "@/lib/demo/jeu-demo";
import { veutEmail } from "@/lib/cabinet/espace";

// Facturation de la plateforme : impayés et relances, codes promo,
// recharges de crédits IA à confirmer, crédits offerts, consommation IA.
const ID = z.string().regex(/^[a-f0-9]{24}$/i);
const debutMois = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

export async function GET() {
  const { denied } = await requireOperateur({ lecture: true });
  if (denied) return denied;
  const maintenant = new Date();
  const [impayes, expirant, codes, usages, recharges, conso] = await Promise.all([
    prismaSystem.cabinet.findMany({ where: { OR: [{ statut: "PAST_DUE" }, { abonnementFin: { lt: maintenant }, plan: { in: ["PRO", "PREMIUM"] }, statut: { not: "CANCELLED" } }] }, select: { id: true, slug: true, nom: true, raisonSociale: true, email: true, plan: true, statut: true, abonnementFin: true, periodicite: true, maxCollaborateurs: true, lastPaidAt: true } }),
    prismaSystem.cabinet.findMany({ where: { abonnementFin: { gte: maintenant, lt: new Date(maintenant.getTime() + 15 * 86_400_000) }, statut: "ACTIVE" }, select: { id: true, slug: true, nom: true, raisonSociale: true, plan: true, abonnementFin: true, periodicite: true } }),
    prismaSystem.codePromo.findMany({ orderBy: { createdAt: "desc" } }),
    prismaSystem.paiementAbonnement.groupBy({ by: ["codePromo"], where: { codePromo: { not: null }, statut: "PAYE" }, _count: { _all: true }, _sum: { remise: true, montant: true } }),
    prismaSystem.rechargeIA.findMany({ where: { statut: "DEMANDEE" }, orderBy: { createdAt: "desc" }, take: 100 }).catch(() => []),
    prismaSystem.usageIA.groupBy({ by: ["cabinetId"], where: { createdAt: { gte: debutMois() } }, _sum: { credits: true }, orderBy: { _sum: { credits: "desc" } }, take: 30 }).catch(() => []),
  ]);
  const ids = [...new Set([...recharges.map((r) => r.cabinetId), ...conso.map((c) => c.cabinetId)].filter(Boolean) as string[])];
  const noms = new Map((await prismaSystem.cabinet.findMany({ where: { id: { in: ids } }, select: { id: true, nom: true, raisonSociale: true, creditsIABonus: true } })).map((c) => [c.id, c]));
  return NextResponse.json({
    impayes: impayes.filter((c) => !SLUGS_DEMO.has(c.slug)), expirant: expirant.filter((c) => !SLUGS_DEMO.has(c.slug)),
    codes: codes.map((c) => { const u = usages.find((x) => x.codePromo === c.code); return { ...c, utilisations: u?._count._all ?? 0, remises: u?._sum.remise ?? 0, encaisse: u?._sum.montant ?? 0 }; }),
    recharges: recharges.map((r) => ({ ...r, cabinet: r.cabinetId ? noms.get(r.cabinetId)?.raisonSociale || noms.get(r.cabinetId)?.nom || "—" : "—" })),
    consommationIA: conso.map((c) => ({ cabinetId: c.cabinetId, cabinet: c.cabinetId ? noms.get(c.cabinetId)?.raisonSociale || noms.get(c.cabinetId)?.nom || "—" : "plateforme", credits: c._sum.credits ?? 0, bonus: c.cabinetId ? noms.get(c.cabinetId)?.creditsIABonus ?? 0 : 0 })),
    email: isEmailSendConfigured(),
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("code"), code: z.string().trim().max(30), description: z.string().trim().min(3).max(200), pourcentage: z.number().int().min(1).max(100), offre: z.enum(["PRO", "GOLD"]).nullable().optional(), periodicite: z.enum(["MENSUEL", "ANNUEL"]).nullable().optional(), fin: z.string().datetime().nullable().optional(), utilisationsMax: z.number().int().min(1).max(100000).nullable().optional() }),
  z.object({ action: z.literal("basculerCode"), id: ID, actif: z.boolean() }),
  z.object({ action: z.literal("relancer"), cabinetId: ID }),
  z.object({ action: z.literal("confirmerRecharge"), id: ID, reference: z.string().trim().min(2).max(120) }),
  z.object({ action: z.literal("offrirCredits"), cabinetId: ID, credits: z.number().int().min(1).max(1_000_000), motif: z.string().trim().min(3).max(300) }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const b = p.data, op = session.email;
  if (b.action === "code") {
    const code = normaliserCode(b.code);
    if (!codeValide(code)) return NextResponse.json({ error: "Code : 3 à 30 lettres majuscules, chiffres ou tirets." }, { status: 400 });
    if (await prismaSystem.codePromo.findUnique({ where: { code } })) return NextResponse.json({ error: "Ce code existe déjà." }, { status: 409 });
    await prismaSystem.codePromo.create({ data: { code, description: b.description, pourcentage: b.pourcentage, offre: b.offre ?? null, periodicite: b.periodicite ?? null, fin: b.fin ? new Date(b.fin) : null, utilisationsMax: b.utilisationsMax ?? null, creePar: op } });
    await journalOperateur(op, "CODE_PROMO_CREE", `${code} : −${b.pourcentage} % (${b.description})`);
    return NextResponse.json({ ok: true, message: `Code ${code} créé.` });
  }
  if (b.action === "basculerCode") {
    const c = await prismaSystem.codePromo.update({ where: { id: b.id }, data: { actif: b.actif } });
    await journalOperateur(op, b.actif ? "CODE_PROMO_ACTIVE" : "CODE_PROMO_DESACTIVE", c.code);
    return NextResponse.json({ ok: true, message: b.actif ? "Code réactivé." : "Code désactivé." });
  }
  if (b.action === "relancer") {
    const c = await prismaSystem.cabinet.findUnique({ where: { id: b.cabinetId }, select: { id: true, nom: true, raisonSociale: true, email: true, abonnementFin: true } });
    if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
    const admins = await prismaSystem.user.findMany({ where: { cabinetId: c.id, role: "ADMIN", isActive: true }, select: { id: true, email: true, firstName: true, preferencesEmails: true } });
    const texte = `Le renouvellement de l'abonnement de ${c.raisonSociale || c.nom}${c.abonnementFin ? `, arrivé à échéance le ${c.abonnementFin.toLocaleDateString("fr-FR")},` : ""} n'a pas encore été réglé. Vos données restent conservées ; pour garder l'offre payante, renouvelez depuis la page Abonnement. Si vous avez déjà payé, répondez à ce message avec la référence du paiement.`;
    await prismaSystem.notification.createMany({ data: admins.map((a) => ({ cabinetId: c.id, userId: a.id, type: "WARNING" as const, title: "Abonnement à renouveler", message: texte, lien: "/abonnement" })) }).catch(() => undefined);
    let envoyes = 0;
    if (isEmailSendConfigured()) {
      const base = process.env.NEXTAUTH_URL || "https://expert-pi.vercel.app";
      for (const a of admins.filter((x) => veutEmail(x.preferencesEmails, "abonnement"))) { try { await sendEmail({ to: a.email, subject: "Cabinet 360 — abonnement à renouveler", text: `Bonjour ${a.firstName},\n\n${texte}\n\n${base}/abonnement\n\nL'équipe Cabinet 360` }); envoyes++; } catch { /* suivant */ } }
    }
    await journalOperateur(op, "RELANCE_IMPAYE", `${admins.length} administrateur(s) notifié(s), ${envoyes} e-mail(s)`, c.id);
    return NextResponse.json({ ok: true, message: `Relance déposée dans les notifications${envoyes ? ` et envoyée par e-mail (${envoyes})` : ""}.` });
  }
  if (b.action === "confirmerRecharge") {
    const maj = await prismaSystem.rechargeIA.updateMany({ where: { id: b.id, statut: "DEMANDEE" }, data: { statut: "PAYEE", payeeAt: new Date(), reference: b.reference } });
    if (maj.count !== 1) return NextResponse.json({ error: "Recharge introuvable ou déjà traitée." }, { status: 409 });
    const r = await prismaSystem.rechargeIA.findUnique({ where: { id: b.id } });
    if (r?.cabinetId) await prismaSystem.cabinet.update({ where: { id: r.cabinetId }, data: { creditsIABonus: { increment: r.credits } } });
    await journalOperateur(op, "RECHARGE_IA_CONFIRMEE", `${r?.credits} crédits, paiement ${b.reference}`, r?.cabinetId ?? null);
    return NextResponse.json({ ok: true, message: `Recharge confirmée : ${r?.credits?.toLocaleString("fr-FR")} crédits ajoutés.` });
  }
  await prismaSystem.cabinet.update({ where: { id: b.cabinetId }, data: { creditsIABonus: { increment: b.credits } } });
  await journalOperateur(op, "CREDITS_IA_OFFERTS", `${b.credits} crédits : ${b.motif}`, b.cabinetId);
  return NextResponse.json({ ok: true, message: `${b.credits.toLocaleString("fr-FR")} crédits IA offerts.` });
}
