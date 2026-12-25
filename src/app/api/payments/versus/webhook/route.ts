import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { prismaSystem } from "@/lib/prisma";
import { champ, confirmationSoldeFacture, invoiceIdDepuisReference } from "@/lib/paiements/versus-protocole";
import { consulterPaiement, ErreurVersus } from "@/lib/paiements/versus";
import { paiementIdDepuisReference } from "@/lib/saas/abonnement";
import { verifierPaiement } from "@/lib/saas/abonnement-serveur";

/**
 * Notifications de Versus Fintech :
 *   https://<domaine>/api/payments/versus/webhook?token=<VERSUS_WEBHOOK_TOKEN>
 *
 * Les notifications Versus ne sont pas signées. Deux protections :
 *  1. le jeton secret de l'URL (comparaison à temps constant) ;
 *  2. surtout, la notification n'est jamais crue : le statut est redemandé à
 *     Versus et la facture n'est soldée que si la confirmation porte la bonne
 *     référence, COMPLETED, XOF et un montant au moins égal au total TTC.
 * Réponses : 200 pour tout événement traité ou ignoré (pas de nouvel essai
 * utile), 5xx si la confirmation est momentanément impossible (Versus réessaie).
 */

function jetonValide(recu: string | null): boolean {
  const attendu = process.env.VERSUS_WEBHOOK_TOKEN || "";
  if (attendu.length < 24 || !recu) return false;
  const a = Buffer.from(attendu);
  const b = Buffer.from(recu);
  return a.length === b.length && timingSafeEqual(a, b);
}

const journal = (cabinetId: string | null, invoiceId: string | null, details: string) =>
  prismaSystem.auditLog.create({ data: { cabinetId, action: "PAYMENT_WEBHOOK", entity: "Invoice", entityId: invoiceId, details } }).catch(() => undefined);

export async function POST(request: Request) {
  if (!process.env.VERSUS_WEBHOOK_TOKEN) return NextResponse.json({ error: "Webhook Versus non configuré." }, { status: 503 });
  if (!jetonValide(new URL(request.url).searchParams.get("token"))) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
  }

  // PAYMENT_INSTRUCTIONS et autres : informatifs, rien à solder.
  if (payload.type !== "TRANSACTION_STATUS") return NextResponse.json({ status: "ACK", traite: false, raison: "evenement_informatif" });

  const refExterne = typeof payload.external_reference === "string" ? payload.external_reference : "";
  // Abonnement Cabinet 360 (offres Pro et Gold) : même principe, le statut est redemandé à Versus avant toute activation.
  const paiementAbo = paiementIdDepuisReference(refExterne);
  if (paiementAbo) {
    const p = await prismaSystem.paiementAbonnement.findUnique({ where: { id: paiementAbo }, select: { id: true, referenceVersus: true, referenceExterne: true } });
    if (!p || p.referenceExterne !== refExterne) return NextResponse.json({ status: "ACK", traite: false, raison: "abonnement_inconnu" });
    const refNotif = String(champ(payload, "reference", "payment_reference") ?? "");
    if (!p.referenceVersus && /^[A-Za-z0-9._:-]{1,100}$/.test(refNotif)) await prismaSystem.paiementAbonnement.update({ where: { id: p.id }, data: { referenceVersus: refNotif } });
    const r = await verifierPaiement(p.id);
    if (r.statut === "EN_ATTENTE" && /injoignable|indisponible/i.test(r.message)) return NextResponse.json({ error: r.message }, { status: 502 });
    return NextResponse.json({ status: "ACK", traite: r.statut === "PAYE", raison: r.message });
  }
  const invoiceId = invoiceIdDepuisReference(refExterne);
  const refVersus = String(champ(payload, "reference", "payment_reference") ?? "");
  if (!invoiceId || !refVersus) return NextResponse.json({ status: "ACK", traite: false, raison: "reference_inconnue" });

  const facture = await prismaSystem.invoice.findUnique({ where: { id: invoiceId }, select: { id: true, cabinetId: true, total: true, status: true, invoiceNumber: true } });
  if (!facture) {
    await journal(null, invoiceId, `Notification Versus ${refVersus} pour une facture introuvable`);
    return NextResponse.json({ status: "ACK", traite: false, raison: "facture_introuvable" });
  }

  let confirmation: unknown;
  try {
    confirmation = await consulterPaiement(refVersus);
  } catch (error) {
    // Confirmation impossible pour l'instant : Versus doit réessayer.
    console.error("Versus — confirmation du statut:", error);
    return NextResponse.json({ error: error instanceof ErreurVersus ? error.message : "Confirmation impossible." }, { status: 502 });
  }

  const verdict = confirmationSoldeFacture(confirmation, { referenceExterne: refExterne, invoiceId, totalTTC: facture.total });
  if (!verdict.ok) {
    await journal(facture.cabinetId, facture.id, `Notification Versus ${refVersus} non retenue pour ${facture.invoiceNumber} : ${verdict.raison}`);
    return NextResponse.json({ status: "ACK", traite: false, raison: verdict.raison });
  }

  // Compare-and-set : une notification rejouée ne solde pas deux fois.
  const transition = await prismaSystem.invoice.updateMany({ where: { id: facture.id, status: { in: ["SENT", "OVERDUE"] } }, data: { status: "PAID", paidDate: new Date() } });
  if (transition.count !== 1) return NextResponse.json({ status: "ACK", traite: false, raison: facture.status === "PAID" ? "deja_payee" : "facture_non_payable" });

  await journal(facture.cabinetId, facture.id, `Paiement Versus ${refVersus} confirmé : ${facture.invoiceNumber} soldée (${verdict.montant} FCFA)`);
  return NextResponse.json({ status: "ACK", traite: true });
}
