import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { recuOuvreDeduction } from "@/lib/ebnl/fiscalite-sn";

// Données du reçu d'un don (impression par le cabinet pour son client).
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireStaff();
  if (denied) return denied;
  const { id } = await params;
  const don = await prisma.donRecu.findFirst({ where: { id } });
  if (!don) return NextResponse.json({ error: "Don introuvable." }, { status: 404 });
  const [client, fiche] = await Promise.all([
    prisma.client.findFirst({ where: { id: don.clientId }, select: { companyName: true, address: true, city: true, ninea: true } }),
    prisma.ficheEbnl.findFirst({ where: { clientId: don.clientId } }),
  ]);
  return NextResponse.json({ don, entite: client, deductible: fiche ? recuOuvreDeduction(fiche) : false, statut: fiche?.statut ?? "ASSOCIATION_DECLAREE" });
}
