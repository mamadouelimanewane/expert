import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { prismaSystem } from "@/lib/prisma";
import { isObjectId } from "@/lib/tenant-security";
import { traiterMessage, ERREURS, type Reponse } from "@/lib/mcp/protocole";
import { outilsCabinet } from "@/lib/mcp/outils-cabinet";
import { rateLimit } from "@/lib/rate-limit";
import { cleAutoriseeMcp } from "@/lib/mcp/acces";

// ─────────────────────────────────────────────────────────────────────────────
// Point d'entrée MCP de Cabinet 360 : https://<domaine>/api/mcp
//
// Authentification : en-tête `Authorization: Bearer c360_live_sk_…`, une clé
// créée dans Paramètres › Clés API. La clé fixe le cabinet ; aucun paramètre de
// la requête ne peut en changer. Outils en lecture seule. Chaque appel est
// journalisé (ApiRequestLog) et met à jour la date de dernière utilisation.
// ─────────────────────────────────────────────────────────────────────────────

const SERVEUR = {
  nom: "cabinet-360",
  version: "1.0.0",
  instructions:
    "Serveur MCP de Cabinet 360 (comptabilité SYSCOHADA, espace OHADA). Outils en lecture seule sur les dossiers du cabinet : commencez par lister_dossiers pour obtenir les clientId. Montants en francs CFA (XOF).",
};

const nonAutorise = (message: string) =>
  NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message } }, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="cabinet-360"' } });

async function authentifier(request: Request) {
  const entete = request.headers.get("authorization") ?? "";
  const cle = entete.match(/^Bearer\s+(c360_live_sk_[a-f0-9]{64})$/i)?.[1];
  if (!cle) return null;
  const hashedKey = createHash("sha256").update(cle).digest("hex");
  const apiKey = await prismaSystem.apiKey.findUnique({ where: { hashedKey }, select: { id: true, cabinetId: true, status: true, scopes: true } });
  if (!apiKey || apiKey.status !== "ACTIVE" || !isObjectId(apiKey.cabinetId)) return null;
  if (!cleAutoriseeMcp(apiKey.scopes)) return null;
  return { apiKeyId: apiKey.id, cabinetId: apiKey.cabinetId };
}

export async function POST(request: Request) {
  const auth = await authentifier(request);
  if (!auth) return nonAutorise("Clé d'API absente, invalide ou révoquée. Créez une clé dans Paramètres › Clés API.");

  // 120 requêtes par minute et par clé : protège le service sans gêner un assistant IA.
  const lim = await rateLimit(`rl:mcp:${auth.apiKeyId}`, 120, 60, { repliMemoire: true });
  if (!lim.success) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32029, message: "Trop de requêtes : réessayez dans une minute." } }, { status: 429, headers: { "Retry-After": "60" } });
  }

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: ERREURS.PARSE, message: "JSON invalide." } }, { status: 400 });
  }

  const outils = outilsCabinet(auth.cabinetId);
  const lot = Array.isArray(corps);
  const messages = lot ? (corps as unknown[]) : [corps];
  if (messages.length === 0 || messages.length > 20) {
    return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: ERREURS.REQUETE_INVALIDE, message: "Lot vide ou trop grand (20 messages au plus)." } }, { status: 400 });
  }

  const reponses: Reponse[] = [];
  for (const m of messages) {
    const r = await traiterMessage(m, outils, SERVEUR);
    if (r) reponses.push(r);
  }

  // Journal d'usage de la clé : n'interrompt jamais la réponse.
  try {
    await prismaSystem.apiKey.update({ where: { id: auth.apiKeyId }, data: { lastUsedAt: new Date() } });
    await prismaSystem.apiRequestLog.create({ data: { cabinetId: auth.cabinetId, apiKeyId: auth.apiKeyId, endpoint: "/api/mcp", method: "POST", statusCode: 200 } });
  } catch (error) {
    console.error("Journal MCP impossible:", error);
  }

  // Uniquement des notifications : 202 sans corps, comme le prévoit le transport HTTP du MCP.
  if (reponses.length === 0) return new NextResponse(null, { status: 202 });
  return NextResponse.json(lot ? reponses : reponses[0], { headers: { "Cache-Control": "no-store" } });
}

/** Ce serveur ne pousse pas de flux : pas de canal SSE. */
export async function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
