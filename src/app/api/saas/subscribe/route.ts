import { NextResponse } from "next/server";
import { evaluerCode, montantRemise } from "@/lib/saas/promo";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { demanderPaiement, ErreurVersus, listerServices } from "@/lib/paiements/versus";
import { depassementOffre, LIBELLE_OFFRE, limitesCabinet, montantAbonnement, offreDePlan, referenceAbonnement, etatEcheance } from "@/lib/saas/abonnement";
import { paiementOuvert, verifierPaiement } from "@/lib/saas/abonnement-serveur";

// Abonnement du cabinet : offre en cours, utilisation, historique ; paiement d'une offre Pro ou Gold par Versus.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const verifier = new URL(req.url).searchParams.get("verifier");
  if (verifier && /^[a-f0-9]{24}$/i.test(verifier)) {
    const p = await prismaSystem.paiementAbonnement.findFirst({ where: { id: verifier, cabinetId: session.cabinetId }, select: { id: true } });
    if (!p) return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
    return NextResponse.json(await verifierPaiement(p.id));
  }
  const [c, utilisateurs, dossiers, paiements] = await Promise.all([
    prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { nom: true, plan: true, statut: true, trialExpiresAt: true, ordreVerifie: true, ordreDemandeAt: true, numeroOrdre: true, maxCollaborateurs: true, abonnementFin: true, periodicite: true, clotureDemandeeAt: true, clotureMotif: true } }),
    prismaSystem.user.count({ where: { cabinetId: session.cabinetId, role: { not: "CLIENT" }, isActive: true } }),
    prismaSystem.client.count({ where: { cabinetId: session.cabinetId, isActive: true } }),
    prismaSystem.paiementAbonnement.findMany({ where: { cabinetId: session.cabinetId }, orderBy: { createdAt: "desc" }, take: 24, select: { id: true, offre: true, periodicite: true, utilisateurs: true, montant: true, statut: true, message: true, lien: true, createdAt: true, confirmeAt: true, numeroRecu: true } }),
  ]);
  if (!c) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
  const ouverture = paiementOuvert();
  let services: { id: number; nom: string }[] = [];
  if (ouverture.ouvert) services = await listerServices().catch(() => []);
  return NextResponse.json({
    offre: offreDePlan(c.plan), statut: c.statut, essaiFin: c.trialExpiresAt, abonnementFin: c.abonnementFin, periodicite: c.periodicite, echeance: etatEcheance(c),
    limites: limitesCabinet(c), utilisation: { utilisateurs, dossiers }, depassement: depassementOffre(limitesCabinet(c), { utilisateurs, dossiers }), cloture: c.clotureDemandeeAt ? { demandeeLe: c.clotureDemandeeAt, motif: c.clotureMotif } : null, ordre: { verifie: c.ordreVerifie, demandeLe: c.ordreDemandeAt, numero: c.numeroOrdre },
    paiement: ouverture, services, paiements, limitesActives: process.env.SAAS_LIMITES_ACTIVES === "actif", estAdmin: session.role === "ADMIN",
  });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("payer"), offre: z.enum(["PRO", "GOLD"]), periodicite: z.enum(["MENSUEL", "ANNUEL"]), utilisateurs: z.number().int().min(1).max(500), serviceId: z.number().int().positive().optional(), numeroCompte: z.string().trim().regex(/^\+?\d{6,15}$/).optional(), codePromo: z.string().trim().max(30).optional() }),
  z.object({ action: z.literal("verifierCode"), code: z.string().trim().max(30), offre: z.enum(["PRO", "GOLD"]), periodicite: z.enum(["MENSUEL", "ANNUEL"]), utilisateurs: z.number().int().min(1).max(500) }),
  z.object({ action: z.literal("ordre") }),
  z.object({ action: z.literal("cloture"), motif: z.string().trim().min(3).max(500), confirmation: z.string().trim().min(1).max(200) }),
  z.object({ action: z.literal("annulerCloture") }),
]);

export async function POST(req: Request) {
  const { session, denied } = await requireStaff(["ADMIN"]);
  if (denied) return denied;
  if (!session.cabinetId) return NextResponse.json({ error: "Cabinet requis." }, { status: 403 });
  const p = schema.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const b = p.data;
  const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: session.cabinetId }, select: { id: true, nom: true, raisonSociale: true, numeroOrdre: true, email: true, phone: true, ordreVerifie: true } });
  if (!cabinet) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });

  if (b.action === "cloture") {
    if (![cabinet.nom, cabinet.raisonSociale].filter(Boolean).some((n) => n!.trim().toLowerCase() === b.confirmation.toLowerCase())) return NextResponse.json({ error: "Pour confirmer, saisissez exactement le nom du cabinet." }, { status: 400 });
    await prismaSystem.cabinet.update({ where: { id: cabinet.id }, data: { clotureDemandeeAt: new Date(), clotureMotif: b.motif } });
    await prismaSystem.auditLog.create({ data: { cabinetId: cabinet.id, userId: session.id, action: "SAAS_CLOTURE_DEMANDE", entity: "Cabinet", entityId: cabinet.id, details: `Clôture du cabinet demandée : ${b.motif}` } }).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "annulerCloture") {
    await prismaSystem.cabinet.update({ where: { id: cabinet.id }, data: { clotureDemandeeAt: null, clotureMotif: null } });
    await prismaSystem.auditLog.create({ data: { cabinetId: cabinet.id, userId: session.id, action: "SAAS_CLOTURE_ANNULEE", entity: "Cabinet", entityId: cabinet.id, details: "Demande de clôture retirée" } }).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "ordre") {
    if (cabinet.ordreVerifie) return NextResponse.json({ error: "Inscription à l'Ordre déjà vérifiée." }, { status: 409 });
    if (!cabinet.numeroOrdre) return NextResponse.json({ error: "Renseignez d'abord le numéro d'inscription à l'Ordre dans l'identité du cabinet (Paramètres)." }, { status: 400 });
    await prismaSystem.cabinet.update({ where: { id: cabinet.id }, data: { ordreDemandeAt: new Date() } });
    await prismaSystem.auditLog.create({ data: { cabinetId: cabinet.id, action: "SAAS_ORDRE_DEMANDE", entity: "Cabinet", entityId: cabinet.id, details: `Vérification de l'inscription à l'Ordre demandée (n° ${cabinet.numeroOrdre})` } }).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }

  if (b.action === "verifierCode") {
    const r = await evaluerCode(b.code, b.offre, b.periodicite);
    if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 400 });
    const calc = montantRemise(montantAbonnement(b.offre, b.periodicite, b.utilisateurs).montant, r.pourcentage);
    return NextResponse.json({ ok: true, code: r.code, pourcentage: r.pourcentage, description: r.description, ...calc });
  }

  const ouverture = paiementOuvert();
  if (!ouverture.ouvert) return NextResponse.json({ error: ouverture.raison }, { status: 503 });
  const utilisateursActuels = await prismaSystem.user.count({ where: { cabinetId: cabinet.id, role: { not: "CLIENT" }, isActive: true } });
  if (b.utilisateurs < utilisateursActuels) return NextResponse.json({ error: `Le cabinet compte ${utilisateursActuels} utilisateurs actifs : l'abonnement doit en couvrir au moins autant.` }, { status: 400 });
  let { montant } = montantAbonnement(b.offre, b.periodicite, b.utilisateurs);
  let promo: { codePromo: string; remise: number } | null = null;
  if (b.codePromo) {
    const r = await evaluerCode(b.codePromo, b.offre, b.periodicite);
    if (!r.ok) return NextResponse.json({ error: r.raison }, { status: 400 });
    const calc = montantRemise(montant, r.pourcentage);
    if (calc.montant <= 0) return NextResponse.json({ error: "Une remise totale ne passe pas par le paiement en ligne : contactez l'équipe." }, { status: 400 });
    montant = calc.montant;
    promo = { codePromo: r.code, remise: calc.remise };
  }
  const paiement = await prismaSystem.paiementAbonnement.create({ data: { cabinetId: cabinet.id, offre: b.offre, periodicite: b.periodicite, utilisateurs: b.utilisateurs, montant, ...(promo ?? {}), referenceExterne: `attente-${Date.now()}-${Math.random().toString(36).slice(2)}`, demandeParId: session.id } });
  const reference = referenceAbonnement(paiement.id);
  await prismaSystem.paiementAbonnement.update({ where: { id: paiement.id }, data: { referenceExterne: reference } });
  const user = await prismaSystem.user.findUnique({ where: { id: session.id }, select: { firstName: true, lastName: true, email: true, phone: true } });
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  try {
    const r = await demanderPaiement({
      name: `Abonnement Cabinet 360 ${LIBELLE_OFFRE[b.offre]} — ${b.periodicite === "ANNUEL" ? "12 mois" : "1 mois"}, ${b.utilisateurs} utilisateur(s)`,
      merchant_name: (process.env.VERSUS_MERCHANT_NAME || "Cabinet 360").slice(0, 100),
      first_name: user?.firstName || cabinet.raisonSociale || cabinet.nom, middle_name: null, last_name: user?.lastName || cabinet.nom,
      external_reference: reference, order_reference: paiement.id,
      phone_number: user?.phone || cabinet.phone || null, email: user?.email || cabinet.email || null,
      success_url: base ? `${base}/abonnement?paiement=${paiement.id}` : null, failure_url: base ? `${base}/abonnement?paiement=${paiement.id}&echec=1` : null,
      amount: montant, currency: "XOF",
      metadata: { source: "cabinet-360-abonnement", cabinetId: cabinet.id, offre: b.offre, periodicite: b.periodicite, utilisateurs: b.utilisateurs },
      ...(b.serviceId ? { service_id: b.serviceId, payment_account_number: b.numeroCompte ?? "" } : {}),
    });
    await prismaSystem.paiementAbonnement.update({ where: { id: paiement.id }, data: { referenceVersus: r.reference ?? null, lien: r.lien ?? null, message: r.instructions ?? null } });
    return NextResponse.json({ paiementId: paiement.id, montant, lien: r.lien ?? null, liensParMoyen: r.liensParMoyen ?? null, instructions: r.instructions ?? null }, { status: 201 });
  } catch (e) {
    await prismaSystem.paiementAbonnement.update({ where: { id: paiement.id }, data: { statut: "ECHEC", message: e instanceof ErreurVersus ? e.message : "Demande de paiement impossible." } });
    return NextResponse.json({ error: e instanceof ErreurVersus ? e.message : "Demande de paiement impossible." }, { status: 502 });
  }
}
