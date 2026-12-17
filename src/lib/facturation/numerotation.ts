import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";

/**
 * Crée la facture en attribuant son numéro séquentiel.
 *
 * `count() + 1` seul est sujet à une course : deux créations simultanées
 * calculent le même numéro et la seconde viole la contrainte d'unicité sur
 * `invoiceNumber`. On réessaie donc sur collision plutôt que de renvoyer une
 * erreur 500 à l'utilisateur.
 */
export async function creerFactureAvecNumero(
    data: Omit<Prisma.InvoiceUncheckedCreateInput, "invoiceNumber">,
    cabinetId: string
) {
    const annee = new Date().getFullYear();
    const base = await prisma.invoice.count({ where: { cabinetId } });

    for (let tentative = 0; tentative < 5; tentative++) {
        const invoiceNumber = `FAC-${annee}-${String(base + 1 + tentative).padStart(3, "0")}`;
        try {
            return await prisma.invoice.create({
                data: { ...data, invoiceNumber },
                include: { client: { omit: { portalToken: true } } }
            });
        } catch (error: unknown) {
            // P2002 = violation de contrainte d'unicité
            if (typeof error !== "object" || error === null || (error as { code?: string }).code !== "P2002") throw error;
        }
    }

    throw new Error("Impossible d'attribuer un numéro de facture unique après 5 tentatives");
}

/**
 * Même numérotation, hors requête utilisateur (tâches planifiées, portail
 * public) : le cabinet est passé explicitement et posé sur la facture.
 */
export async function creerFactureSysteme(
    data: Omit<Prisma.InvoiceUncheckedCreateInput, "invoiceNumber" | "cabinetId">,
    cabinetId: string
) {
    const { prismaSystem } = await import("@/lib/prisma");
    const annee = new Date().getFullYear();
    const base = await prismaSystem.invoice.count({ where: { cabinetId } });
    for (let tentative = 0; tentative < 5; tentative++) {
        const invoiceNumber = `FAC-${annee}-${String(base + 1 + tentative).padStart(3, "0")}`;
        try {
            return await prismaSystem.invoice.create({ data: { ...data, cabinetId, invoiceNumber }, select: { id: true, invoiceNumber: true, total: true } });
        } catch (error: unknown) {
            if (typeof error !== "object" || error === null || (error as { code?: string }).code !== "P2002") throw error;
        }
    }
    throw new Error("Impossible d'attribuer un numéro de facture unique après 5 tentatives");
}
