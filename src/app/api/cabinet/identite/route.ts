import { NextResponse } from "next/server";
import { z } from "zod";
import prisma, { prismaSystem } from "@/lib/prisma";
import { requireAdmin, requireStaff } from "@/lib/api-auth";
import { AuditService } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { manquantsEmetteur } from "@/lib/facturation/conformite-dgid";

/**
 * Identité légale du cabinet, imprimée sur ses factures d'honoraires :
 * raison sociale, NINEA, RCCM, adresse, n° d'inscription à l'Ordre.
 * Lecture : tout le personnel du cabinet. Modification : administrateurs.
 */

const champ = (max: number) => z.string().trim().max(max).optional().transform((v) => (v === "" ? null : v));

const identiteSchema = z.object({
    raisonSociale: champ(200),
    ninea: champ(30),
    rccm: champ(60),
    adresse: champ(300),
    ville: champ(100),
    email: z.union([z.literal(""), z.string().trim().email("Adresse email invalide").max(200)]).optional().transform((v) => (v === "" ? null : v)),
    phone: champ(40),
    numeroOrdre: champ(60),
});

const SELECTION = { id: true, nom: true, pays: true, phone: true, raisonSociale: true, ninea: true, rccm: true, adresse: true, ville: true, email: true, numeroOrdre: true } as const;

function avecControle(cabinet: { nom: string; raisonSociale: string | null; ninea: string | null; rccm: string | null; adresse: string | null; ville: string | null; pays: string }) {
    return manquantsEmetteur({ nom: cabinet.raisonSociale || cabinet.nom, ninea: cabinet.ninea, rccm: cabinet.rccm, adresse: cabinet.adresse, ville: cabinet.ville, pays: cabinet.pays });
}

export async function GET() {
    const { session, denied } = await requireStaff();
    if (denied) return denied;
    try {
        const cabinet = await prisma.cabinet.findUnique({ where: { id: session.cabinetId! }, select: SELECTION });
        if (!cabinet) return NextResponse.json({ error: "Cabinet introuvable." }, { status: 404 });
        return NextResponse.json({ cabinet, manquants: avecControle(cabinet) });
    } catch (error) {
        console.error("Erreur GET cabinet/identite:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}

export async function PATCH(request: Request) {
    const { session, denied } = await requireAdmin();
    if (denied) return denied;
    const { data, invalid } = await parseBody(request, identiteSchema);
    if (invalid) return invalid;
    try {
        // Les écritures sur Cabinet passent par le client système, toujours
        // limitées au cabinet de la session.
        const cabinet = await prismaSystem.cabinet.update({
            where: { id: session.cabinetId! },
            data: {
                ...(data.raisonSociale !== undefined && { raisonSociale: data.raisonSociale }),
                ...(data.ninea !== undefined && { ninea: data.ninea }),
                ...(data.rccm !== undefined && { rccm: data.rccm }),
                ...(data.adresse !== undefined && { adresse: data.adresse }),
                ...(data.ville !== undefined && { ville: data.ville }),
                ...(data.email !== undefined && { email: data.email }),
                ...(data.phone !== undefined && { phone: data.phone }),
                ...(data.numeroOrdre !== undefined && { numeroOrdre: data.numeroOrdre }),
            },
            select: SELECTION,
        });
        await AuditService.log({ action: "UPDATE", entity: "CABINET", entityId: cabinet.id, details: "Identité légale du cabinet mise à jour (mentions de facture)" });
        return NextResponse.json({ cabinet, manquants: avecControle(cabinet) });
    } catch (error) {
        console.error("Erreur PATCH cabinet/identite:", error);
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }
}
