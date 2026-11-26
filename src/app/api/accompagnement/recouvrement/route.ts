import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth-helpers";
import prisma from "@/lib/prisma";
import {
  analyserPortefeuilleFactures,
  type FactureImpayée,
} from "@/lib/ohada/cockpit-recouvrement";

export async function GET() {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const invoices = await prisma.invoice.findMany({
      where: {
        status: { in: ["SENT", "OVERDUE", "PARTIALLY_PAID"] as any },
      },
      include: {
        client: {
          select: {
            companyName: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
          },
        },
      },
      orderBy: { dueDate: "asc" },
      take: 50,
    });

    const aujourdhui = new Date().toISOString().slice(0, 10);
    const factures: FactureImpayée[] = invoices.map((inv) => {
      const clientNom =
        inv.client.companyName ||
        `${inv.client.firstName || ""} ${inv.client.lastName || ""}`.trim() ||
        "Client Inconnu";
      return {
        numéroFacture: inv.invoiceNumber,
        clientNom,
        clientTéléphone: inv.client.phone || undefined,
        clientEmail: inv.client.email || undefined,
        montantTTCXOF: inv.total,
        montantPayéXOF: 0,
        dateÉchéance: inv.dueDate.toISOString().slice(0, 10),
        dateAujourdhui: aujourdhui,
      };
    });

    const resultat = analyserPortefeuilleFactures(factures);
    return NextResponse.json({ factures, resultat });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const denied = await requireStaff();
  if (denied) return denied;

  try {
    const body = (await req.json()) as { factures?: FactureImpayée[] };
    if (!body || !Array.isArray(body.factures)) {
      return NextResponse.json(
        { error: "Liste des factures impayées manquante" },
        { status: 400 }
      );
    }

    const resultat = analyserPortefeuilleFactures(body.factures);
    return NextResponse.json(resultat);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur interne" },
      { status: 500 }
    );
  }
}
