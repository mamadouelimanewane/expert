import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { etatMaintenance } from "@/lib/plateforme/maintenance";

// Page de statut publique : incidents et maintenances que l'équipe a choisi de rendre publics.
export const dynamic = "force-dynamic";

async function sonderBase() {
  const t0 = Date.now();
  try {
    await prismaSystem.$runCommandRaw({ ping: 1 });
    const ms = Date.now() - t0;
    return { etat: ms > 1500 ? "lent" : "ok", latenceMs: ms };
  } catch { return { etat: "panne", latenceMs: null }; }
}

export async function GET() {
  const base = await sonderBase();
  const depuis = new Date(Date.now() - 30 * 86_400_000);
  const [annonces, maintenance] = await Promise.all([
    prismaSystem.annonce.findMany({ where: { publique: true, type: { in: ["INCIDENT", "MAINTENANCE"] }, debut: { gte: depuis } }, orderBy: { debut: "desc" }, take: 30, select: { id: true, titre: true, message: true, type: true, statutIncident: true, debut: true, fin: true, suivi: true } }),
    etatMaintenance(prismaSystem),
  ]);
  const enCours = annonces.filter((a) => a.type === "INCIDENT" && a.statutIncident !== "RESOLU");
  return NextResponse.json({
    etat: maintenance.active ? "maintenance" : enCours.length || base.etat === "panne" ? "incident" : "operationnel",
    sondes: { application: "ok", baseDeDonnees: base.etat, latenceMs: base.latenceMs, verifieLe: new Date().toISOString() },
    maintenance: maintenance.active ? { message: maintenance.message, fin: maintenance.fin } : null,
    historique: annonces,
  }, { headers: { "Cache-Control": "public, max-age=60" } });
}
