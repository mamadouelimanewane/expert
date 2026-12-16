import { NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { construireDemandePaiement, referenceExterne } from "@/lib/paiements/versus-protocole";
import { demanderPaiement, ErreurVersus, listerServices, versusConfigure } from "@/lib/paiements/versus";

/**
 * Paiement d'une facture d'honoraires via l'agrégateur Versus Fintech.
 * GET  : l'écran sait si Versus est configuré et quels moyens il propose.
 * POST : crée une demande de paiement et renvoie le lien à transmettre au client.
 */

export async function GET() {
    const { denied } = await requireStaff();
    if (denied) return denied;
    if (!versusConfigure()) return NextResponse.json({ configure: false, services: [] });
    try {
        return NextResponse.json({ configure: true, services: await listerServices() });
    } catch (error) {
        const message = error instanceof ErreurVersus ? error.message : "Versus injoignable.";
        return NextResponse.json({ configure: true, services: [], erreur: message });
    }
}

const demandeSchema = z.object({
    invoiceId: z.string().regex(/^[a-f0-9]{24}$/i, "Facture invalide"),
    serviceId: z.number().int().positive().optional(),
    numeroCompte: z.string().trim().max(30).optional(),
});

export async function POST(request: Request) {
    const { session, denied } = await requireWriteAccess();
    if (denied) return denied;
    const { data, invalid } = await parseBody(request, demandeSchema);
    if (invalid) return invalid;
    if (!versusConfigure()) return NextResponse.json({ error: "Paiement Versus non configuré sur ce serveur." }, { status: 503 });

    const facture = await prisma.invoice.findFirst({
        where: { id: data.invoiceId, cabinetId: session.cabinetId },
        select: { id: true, invoiceNumber: true, total: true, status: true, client: { select: { companyName: true, firstName: true, lastName: true, email: true, phone: true } } },
    });
    if (!facture) return NextResponse.json({ error: "Facture introuvable dans ce cabinet." }, { status: 404 });
    if (facture.status !== "SENT" && facture.status !== "OVERDUE") {
        return NextResponse.json({ error: "Seule une facture émise et non payée peut être réglée en ligne." }, { status: 409 });
    }
    if (data.serviceId !== undefined && !data.numeroCompte) {
        return NextResponse.json({ error: "Indiquez le numéro de compte (téléphone) du payeur pour ce moyen de paiement." }, { status: 400 });
    }

    const cabinet = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { nom: true, raisonSociale: true } });
    const reference = referenceExterne(facture.id);
    const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");

    try {
        const resultat = await demanderPaiement(construireDemandePaiement(facture, {
            nomMarchand: cabinet?.raisonSociale || cabinet?.nom || "Cabinet 360",
            reference,
            serviceId: data.serviceId,
            numeroCompte: data.numeroCompte,
            urlSucces: base ? `${base}/?paiement=ok` : null,
            urlEchec: base ? `${base}/?paiement=echec` : null,
        }));
        await AuditService.log({ action: "PAYMENT_REQUEST", entity: "Invoice", entityId: facture.id, details: `Demande de paiement Versus ${reference} pour ${facture.invoiceNumber} (${Math.round(facture.total)} FCFA)` });
        return NextResponse.json({
            reference,
            referenceVersus: resultat.reference ?? null,
            lien: resultat.lien ?? null,
            liensParMoyen: resultat.liensParMoyen ?? null,
            instructions: resultat.instructions ?? null,
        }, { status: 201 });
    } catch (error) {
        console.error("Versus — demande de paiement:", error);
        const message = error instanceof ErreurVersus ? error.message : "Demande de paiement impossible.";
        return NextResponse.json({ error: message }, { status: 502 });
    }
}
