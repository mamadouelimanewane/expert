import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { isCabinetActif } from "@/lib/tenant";
import { ERREURS, traiterMessage, type Reponse } from "@/lib/mcp/protocole";
import { outilsClient } from "@/lib/mcp/outils-client";

// Serveur MCP du client : https://<domaine>/api/portal/mcp
// Authentification : en-tête `Authorization: Bearer <jeton du portail client>`.
// Le jeton désigne un seul client ; les outils sont en lecture seule.

const SERVEUR = { nom: "cabinet-360-espace-client", version: "1.0.0", instructions: "Espace client d'un cabinet d'expertise comptable : ce que le cabinet attend du client, ses échéances, ses honoraires, ses documents et ses signatures en attente. Montants en francs CFA (XOF)." };

export async function POST(req: Request) {
  const jeton = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(\S{32,512})$/)?.[1];
  const client = jeton ? await prismaSystem.client.findFirst({ where: { portalToken: jeton }, select: { id: true, cabinetId: true, portalEnabled: true } }) : null;
  const cabinet = client?.cabinetId ? await prismaSystem.cabinet.findUnique({ where: { id: client.cabinetId } }) : null;
  if (!client || !client.portalEnabled || !client.cabinetId || !cabinet || !isCabinetActif(cabinet as never)) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Lien d'espace client invalide ou désactivé." } }, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="cabinet-360-client"' } });
  }
  let corps: unknown;
  try { corps = await req.json(); } catch { return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: ERREURS.PARSE, message: "JSON invalide." } }, { status: 400 }); }
  const outils = outilsClient(client.cabinetId, client.id);
  const lot = Array.isArray(corps);
  const messages = lot ? (corps as unknown[]) : [corps];
  if (!messages.length || messages.length > 20) return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: ERREURS.REQUETE_INVALIDE, message: "Lot vide ou trop grand." } }, { status: 400 });
  const reponses: Reponse[] = [];
  for (const m of messages) { const r = await traiterMessage(m, outils, SERVEUR); if (r) reponses.push(r); }
  if (!reponses.length) return new NextResponse(null, { status: 202 });
  return NextResponse.json(lot ? reponses : reponses[0]);
}

export async function GET() { return new NextResponse(null, { status: 405, headers: { Allow: "POST" } }); }
