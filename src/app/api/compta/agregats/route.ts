import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { OBJECT_ID } from "@/lib/compta/ids";
import { calculerAgregats } from "@/lib/compta/agregats";

// GET ?clientId&exercice : identité du dossier et agrégats de la balance (capital, réserves, résultat, CA…).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const exercice = Number(u.searchParams.get("exercice")) || new Date().getFullYear() - 1;
  if (!OBJECT_ID.test(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { id: true, companyName: true, firstName: true, lastName: true, ninea: true, rccm: true, country: true, address: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });
  const groupes = await prisma.ligneEcriture.groupBy({ by: ["compte"], where: { clientId, exercice, validee: true }, _sum: { debit: true, credit: true } });
  const agregats = calculerAgregats(groupes.map((g) => ({ compte: g.compte, debit: g._sum.debit ?? 0, credit: g._sum.credit ?? 0 })));
  return NextResponse.json({
    dossier: { id: client.id, nom: client.companyName || `${client.firstName ?? ""} ${client.lastName ?? ""}`.trim(), ninea: client.ninea, rccm: client.rccm, pays: client.country, adresse: client.address },
    exercice, agregats,
  });
}
