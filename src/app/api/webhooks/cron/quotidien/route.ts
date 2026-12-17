import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { relancesAutomatiques } from "@/lib/demandes/serveur";
import { genererFacturesRecurrentes } from "@/lib/facturation/recurrente";
import { prismaSystem } from "@/lib/prisma";

// Tâche quotidienne (Vercel Cron) : relances des demandes au client,
// factures des abonnements, expiration des propositions.
// Protégée par CRON_SECRET (Vercel l'envoie dans « Authorization: Bearer … »).
export const maxDuration = 300;

function autorise(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const recu = Buffer.from(req.headers.get("authorization") ?? "");
  const attendu = Buffer.from(`Bearer ${secret}`);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export async function GET(req: Request) {
  if (!autorise(req)) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const maintenant = new Date();
  const resultat: Record<string, unknown> = { at: maintenant.toISOString() };
  try { resultat.relances = await relancesAutomatiques(maintenant); } catch (e) { resultat.relances = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try { resultat.facturation = await genererFacturesRecurrentes(maintenant); } catch (e) { resultat.facturation = { erreur: e instanceof Error ? e.message : "erreur" }; }
  try {
    const envoyees = await prismaSystem.proposal.findMany({ where: { status: "SENT", envoyeeAt: { not: null } }, select: { id: true, envoyeeAt: true, validiteJours: true }, take: 5000 });
    const expirees = envoyees.filter((p) => p.envoyeeAt!.getTime() + (p.validiteJours ?? 30) * 86_400_000 < maintenant.getTime()).map((p) => p.id);
    if (expirees.length) await prismaSystem.proposal.updateMany({ where: { id: { in: expirees }, status: "SENT" }, data: { status: "EXPIRED" } });
    resultat.propositionsExpirees = expirees.length;
  } catch (e) { resultat.propositionsExpirees = { erreur: e instanceof Error ? e.message : "erreur" }; }
  console.log("Tâche quotidienne :", JSON.stringify(resultat));
  return NextResponse.json(resultat);
}
