import { NextRequest, NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { portalTokenFromRequest, withPortalClient } from "@/lib/portal-auth";
import { construireDemandePaiement, referenceExterne } from "@/lib/paiements/versus-protocole";
import { demanderPaiement, ErreurVersus, versusConfigure } from "@/lib/paiements/versus";
import { urlPublique } from "@/lib/signature/serveur";

// Factures d'honoraires du client, côté portail, et paiement en un clic
// (Wave, Orange Money, carte… via Versus). La facture passe « payée »
// uniquement quand Versus confirme le paiement (webhook contre-vérifié).

export async function GET(req: NextRequest) {
  const r = await withPortalClient(portalTokenFromRequest(req), async (owner) => {
    const factures = await prismaSystem.invoice.findMany({
      where: { cabinetId: owner.cabinetId, clientId: owner.id, status: { in: ["SENT", "OVERDUE", "PAID"] } },
      select: { id: true, invoiceNumber: true, issueDate: true, dueDate: true, paidDate: true, total: true, status: true },
      orderBy: { issueDate: "desc" },
      take: 60,
    });
    return NextResponse.json({ paiementEnLigne: versusConfigure(), factures });
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}

export async function POST(req: NextRequest) {
  const token = portalTokenFromRequest(req);
  const r = await withPortalClient(token, async (owner) => {
    const body = (await req.json().catch(() => null)) as { invoiceId?: string } | null;
    if (!body?.invoiceId || !/^[a-f0-9]{24}$/i.test(body.invoiceId)) return NextResponse.json({ error: "Facture inconnue." }, { status: 400 });
    if (!versusConfigure()) return NextResponse.json({ error: "Le paiement en ligne n'est pas encore activé par votre cabinet." }, { status: 503 });
    const facture = await prismaSystem.invoice.findFirst({
      where: { id: body.invoiceId, cabinetId: owner.cabinetId, clientId: owner.id, status: { in: ["SENT", "OVERDUE"] } },
      select: { id: true, invoiceNumber: true, total: true, client: { select: { companyName: true, firstName: true, lastName: true, email: true, phone: true } } },
    });
    if (!facture) return NextResponse.json({ error: "Cette facture n'est pas à régler." }, { status: 404 });
    const cabinet = await prismaSystem.cabinet.findUnique({ where: { id: owner.cabinetId }, select: { nom: true, raisonSociale: true } });
    const reference = referenceExterne(facture.id);
    try {
      const resultat = await demanderPaiement(construireDemandePaiement(facture, {
        nomMarchand: cabinet?.raisonSociale || cabinet?.nom || "Cabinet 360",
        reference,
        urlSucces: token ? urlPublique(`/portal/${token}?paiement=ok`) : null,
        urlEchec: token ? urlPublique(`/portal/${token}?paiement=echec`) : null,
      }));
      await prismaSystem.auditLog.create({ data: { cabinetId: owner.cabinetId, action: "PAYMENT_REQUEST", entity: "Invoice", entityId: facture.id, details: `Paiement lancé depuis le portail client pour ${facture.invoiceNumber} (${Math.round(facture.total)} FCFA), réf. ${reference}` } }).catch(() => null);
      return NextResponse.json({ lien: resultat.lien ?? null, instructions: resultat.instructions ?? null });
    } catch (e) {
      const message = e instanceof ErreurVersus ? e.message : "Le service de paiement ne répond pas. Réessayez plus tard.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  });
  return r ?? NextResponse.json({ error: "Portail introuvable ou désactivé." }, { status: 401 });
}
