import { creerFactureAvecNumero } from "@/lib/facturation/numerotation";
import { after } from "next/server";
import { emettreWebhook } from "@/lib/webhooks/emettre";
import { NextResponse } from "next/server";

import { InvoiceStatus, type Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireStaff, requireWriteAccess, estIntrouvable } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { parsePagination, reponsePaginee } from "@/lib/pagination";
import { invoiceCreateSchema, invoiceUpdateSchema, parseBody } from "@/lib/validation";
import { manquantsAvantEmission, tauxTvaAutorise, transitionAutorisee, TAUX_TVA_SENEGAL } from "@/lib/facturation/conformite-dgid";

export async function GET(request: Request) {
    const { session, denied } = await requireStaff();
    if (denied) return denied;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const clientId = searchParams.get("clientId");
    const pagination = parsePagination(searchParams);

    if (clientId && !isObjectId(clientId)) {
        return NextResponse.json({ error: "clientId invalide" }, { status: 400 });
    }

    try {
        const where: Prisma.InvoiceWhereInput = { cabinetId: session.cabinetId };
        if (clientId) where.clientId = clientId;
        if (status && status !== "tous") {
            const statusMap: Record<string, InvoiceStatus> = {
                payee: "PAID",
                retard: "OVERDUE",
                brouillon: "DRAFT",
                envoyee: "SENT"
            };
            const resolvedStatus = statusMap[status] ?? status.toUpperCase();
            if (!Object.values(InvoiceStatus).includes(resolvedStatus as InvoiceStatus)) return NextResponse.json({ error: "Statut de facture invalide." }, { status: 400 });
            where.status = resolvedStatus as InvoiceStatus;
        }

        // Les KPI passent par `aggregate` et portent sur la totalité des
        // factures : la pagination ne concerne que la liste affichée.
        const [invoices, total, paidTotal, pendingTotal, overdueCount] = await Promise.all([
            prisma.invoice.findMany({
                where,
                include: { client: { omit: { portalToken: true } } },
                orderBy: { issueDate: "desc" },
                skip: pagination.skip,
                take: pagination.take
            }),
            prisma.invoice.count({ where }),
            prisma.invoice.aggregate({
                _sum: { total: true },
                where: { ...where, status: "PAID" }
            }),
            prisma.invoice.aggregate({
                _sum: { total: true },
                where: { ...where, status: { in: ["SENT", "OVERDUE"] } }
            }),
            prisma.invoice.count({ where: { ...where, status: "OVERDUE" } })
        ]);

        return NextResponse.json({
            invoices,
            pagination: reponsePaginee(invoices, total, pagination),
            kpis: {
                paid: paidTotal._sum.total || 0,
                pending: pendingTotal._sum.total || 0,
                overdueCount
            }
        });
    } catch (error: unknown) {
        console.error("Invoices GET error:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const { session, denied } = await requireWriteAccess();
    if (denied) return denied;

    const { data: body, invalid } = await parseBody(request, invoiceCreateSchema);
    if (invalid) return invalid;

    try {
        const client = await prisma.client.findFirst({ where: { id: body.clientId, cabinetId: session.cabinetId }, select: { id: true } });
        if (!client) return NextResponse.json({ error: "Client introuvable dans ce cabinet." }, { status: 404 });
        const subtotal = body.lines.reduce((acc, l) => acc + l.quantity * l.unitPrice, 0);
        const taxRate = body.taxRate ?? 18;
        const cabinet = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: { pays: true } });
        if (!tauxTvaAutorise(taxRate, cabinet?.pays)) {
            return NextResponse.json({ error: `Taux de TVA non admis. Taux légaux au Sénégal : ${TAUX_TVA_SENEGAL.join(", ")} %.` }, { status: 400 });
        }
        const taxAmount = (subtotal * taxRate) / 100;
        const total = subtotal + taxAmount;

        const invoice = await creerFactureAvecNumero({
            cabinetId: session.cabinetId,
            issueDate: new Date(),
            dueDate: body.dueDate,
            status: "DRAFT",
            subtotal,
            taxRate,
            taxAmount,
            total,
            notes: body.notes ?? "",
            clientId: body.clientId,
            // Détail conservé pour l'édition de la facture (auparavant seuls
            // les totaux étaient stockés : une facture n'avait aucune ligne).
            lines: body.lines.map((l) => ({
                designation: l.designation ?? "",
                quantity: l.quantity,
                unitPrice: l.unitPrice,
                amount: Math.round(l.quantity * l.unitPrice * 100) / 100,
            })),
        }, session.cabinetId!);

        const cab = session.cabinetId!;
        after(() => emettreWebhook(cab, "invoice.created", { id: invoice.id, numero: (invoice as { invoiceNumber?: string }).invoiceNumber ?? null, clientId: body.clientId, total, statut: "DRAFT" }));
        return NextResponse.json({ invoice }, { status: 201 });
    } catch (error: unknown) {
        console.error("Invoice POST error:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}

export async function PATCH(request: Request) {
    const { session, denied } = await requireWriteAccess();
    if (denied) return denied;

    const { data: body, invalid } = await parseBody(request, invoiceUpdateSchema);
    if (invalid) return invalid;

    try {
        const { id, status, paidDate } = body;

        const existing = await prisma.invoice.findFirst({
            where: { id, cabinetId: session.cabinetId },
            select: {
                id: true, status: true, taxRate: true, notes: true, lines: true,
                client: { select: { companyName: true, firstName: true, lastName: true, address: true, city: true, ninea: true, ifu: true, nif: true, subjectToTva: true } },
            },
        });
        if (!existing) return NextResponse.json({ error: "Facture introuvable dans ce cabinet." }, { status: 404 });

        // Une facture émise ne revient jamais en brouillon ; payée ou annulée,
        // elle est définitive (la correction passe par une nouvelle facture).
        if (!transitionAutorisee(existing.status, status)) {
            return NextResponse.json({ error: `Changement de statut refusé : une facture ${existing.status} ne peut pas passer en ${status}.` }, { status: 409 });
        }

        // Émission : toutes les mentions obligatoires doivent figurer sur la facture.
        if (existing.status === "DRAFT" && status === "SENT") {
            const cabinet = await prisma.cabinet.findUnique({
                where: { id: session.cabinetId! },
                select: { nom: true, raisonSociale: true, ninea: true, rccm: true, adresse: true, ville: true, pays: true },
            });
            const c = existing.client;
            const manquants = manquantsAvantEmission(
                cabinet ? { ...cabinet, nom: cabinet.raisonSociale || cabinet.nom } : null,
                c ? { nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim(), adresse: c.address, ville: c.city, ninea: c.ninea, ifu: c.ifu, nif: c.nif, subjectToTva: c.subjectToTva } : null,
                { taxRate: existing.taxRate, notes: existing.notes, lines: Array.isArray(existing.lines) ? (existing.lines as { designation?: string }[]) : [] },
            );
            if (manquants.length > 0) {
                return NextResponse.json({ error: `Facture non émise : mentions obligatoires manquantes (${manquants.join(", ")}).`, manquants }, { status: 422 });
            }
        }
        await prisma.invoice.updateMany({
            where: { id, cabinetId: session.cabinetId },
            data: {
                status,
                ...(status === "PAID" && { paidDate: paidDate ?? new Date() })
            }
        });
        const invoice = await prisma.invoice.findFirst({ where: { id, cabinetId: session.cabinetId } });
        if (!invoice) return NextResponse.json({ error: "Facture introuvable dans ce cabinet." }, { status: 404 });
        if (status === "PAID" && existing.status !== "PAID") {
            const cab = session.cabinetId!;
            after(() => emettreWebhook(cab, "invoice.paid", { id: invoice.id, numero: invoice.invoiceNumber, clientId: invoice.clientId, total: invoice.total, payeeLe: invoice.paidDate }));
        }

        return NextResponse.json({ invoice });
    } catch (error: unknown) {
        if (estIntrouvable(error)) {
            return NextResponse.json({ error: "Facture introuvable." }, { status: 404 });
        }
        console.error("Invoice PATCH error:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}
