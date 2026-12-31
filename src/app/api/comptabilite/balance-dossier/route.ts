import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import prisma from "@/lib/prisma";
import { isObjectId } from "@/lib/tenant-security";
import { obtenirBalance } from "@/lib/ohada/balance-source";
import { soldesDepuisBalance } from "@/lib/compta/balance-dossier";
import { listeClients } from "@/lib/financement/serveur";

// GET ?clientId=&periode=AAAA-MM : soldes du dossier à la fin de la période (balance importée, sinon écritures validées).
// Sans clientId : la liste des dossiers du cabinet, pour le sélecteur des écrans d'analyse.
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ clients: await listeClients(session.cabinetId!) });
  if (!isObjectId(clientId)) return NextResponse.json({ error: "clientId invalide." }, { status: 400 });
  const periode = u.searchParams.get("periode") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) return NextResponse.json({ error: "Période AAAA-MM attendue." }, { status: 400 });
  const client = await prisma.client.findFirst({ where: { id: clientId, cabinetId: session.cabinetId }, select: { companyName: true, firstName: true, lastName: true } });
  if (!client) return NextResponse.json({ error: "Dossier introuvable dans ce cabinet." }, { status: 404 });
  const { balance, source } = await obtenirBalance(clientId, periode);
  const lignes = soldesDepuisBalance(balance);
  return NextResponse.json({
    raisonSociale: client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Dossier",
    periode, source: source.type, lignes,
  });
}
