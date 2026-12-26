import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { lireJetonDesinscription } from "@/lib/commercial/pilotage";
import { rateLimit } from "@/lib/rate-limit";

// Désinscription des messages commerciaux (lien signé reçu par e-mail).
// Les messages de service (sécurité, facturation, invitations) continuent.
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
  const limite = await rateLimit("desinscription:" + ip, 20, 3600, { repliMemoire: true });
  if (!limite.success) return NextResponse.json({ error: "Trop de demandes : réessayez plus tard." }, { status: 429 });
  const corps = (await req.json().catch(() => null)) as { t?: unknown } | null;
  const j = typeof corps?.t === "string" ? lireJetonDesinscription(corps.t) : null;
  if (!j) return NextResponse.json({ error: "Lien de désinscription invalide." }, { status: 400 });
  if (j.type === "cabinet") await prismaSystem.cabinet.updateMany({ where: { id: j.id, marketingDesinscritLe: null }, data: { marketingDesinscritLe: new Date() } });
  else await prismaSystem.demandeEssai.updateMany({ where: { id: j.id, desinscritLe: null }, data: { desinscritLe: new Date() } });
  return NextResponse.json({ ok: true });
}
