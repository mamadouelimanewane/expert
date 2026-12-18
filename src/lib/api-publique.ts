import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { isObjectId } from "@/lib/tenant-security";

// ─────────────────────────────────────────────────────────────────────────────
// API publique v1 : authentification par clé (Paramètres › Clés API), même
// format que le serveur MCP. Le cabinet vient de la clé, jamais de la requête.
// Une clé sans portée explicite lit tout ; l'écriture exige la portée
// « ecritures:ecrire ». Chaque appel est journalisé.
// ─────────────────────────────────────────────────────────────────────────────

export const PORTEES = { LECTURE: "lecture", ECRITURES: "ecritures:ecrire" } as const;
export type Acces = { cabinetId: string; apiKeyId: string; scopes: string[] };

export function erreurApi(statut: number, code: string, message: string) {
  return NextResponse.json({ erreur: { code, message } }, { status: statut, headers: statut === 401 ? { "WWW-Authenticate": 'Bearer realm="cabinet-360"' } : undefined });
}

export async function authentifierCle(req: Request, portee: string = PORTEES.LECTURE): Promise<Acces | NextResponse> {
  const cle = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(c360_live_sk_[a-f0-9]{64})$/i)?.[1];
  if (!cle) return erreurApi(401, "cle_absente", "En-tête Authorization: Bearer c360_live_sk_… requis.");
  const hashedKey = createHash("sha256").update(cle).digest("hex");
  const k = await prismaSystem.apiKey.findUnique({ where: { hashedKey }, select: { id: true, cabinetId: true, status: true, scopes: true } });
  if (!k || k.status !== "ACTIVE" || !isObjectId(k.cabinetId)) return erreurApi(401, "cle_invalide", "Clé invalide ou révoquée.");
  const scopes = k.scopes ?? [];
  const autorise = portee === PORTEES.LECTURE ? scopes.length === 0 || scopes.includes(PORTEES.LECTURE) || scopes.includes("*") : scopes.includes(portee) || scopes.includes("*");
  if (!autorise) return erreurApi(403, "portee_insuffisante", `Cette clé n'a pas la portée « ${portee} ».`);
  return { cabinetId: k.cabinetId, apiKeyId: k.id, scopes };
}

export async function journaliser(acces: Acces, req: Request, statut: number) {
  try {
    const u = new URL(req.url);
    await prismaSystem.apiKey.update({ where: { id: acces.apiKeyId }, data: { lastUsedAt: new Date() } });
    await prismaSystem.apiRequestLog.create({ data: { cabinetId: acces.cabinetId, apiKeyId: acces.apiKeyId, endpoint: u.pathname, method: req.method, statusCode: statut } });
  } catch { /* le journal n'interrompt jamais la réponse */ }
}

export function pagination(req: Request): { limite: number; decalage: number } {
  const u = new URL(req.url);
  const limite = Math.min(500, Math.max(1, Number(u.searchParams.get("limite") ?? 100) || 100));
  const decalage = Math.max(0, Number(u.searchParams.get("decalage") ?? 0) || 0);
  return { limite, decalage };
}

export async function repondre(acces: Acces, req: Request, corps: unknown, statut = 200) {
  await journaliser(acces, req, statut);
  return NextResponse.json(corps, { status: statut, headers: { "Cache-Control": "no-store" } });
}
