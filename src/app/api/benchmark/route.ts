import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireStaff } from "@/lib/api-auth";
import { isObjectId } from "@/lib/tenant-security";
import { normaliserDateISO } from "@/lib/validation";
import { positionner, ratiosDepuisFlux, type Flux, type Ratios } from "@/lib/benchmark/portefeuille";

export const maxDuration = 60;

// GET ?clientId=&exercice=AAAA : le dossier face aux autres dossiers du même secteur (sinon du portefeuille).
export async function GET(req: Request) {
  const { session, denied } = await requireStaff();
  if (denied) return denied;
  const u = new URL(req.url);
  const clientId = u.searchParams.get("clientId") ?? "";
  const exercice = /^\d{4}$/.test(u.searchParams.get("exercice") ?? "") ? u.searchParams.get("exercice")! : String(new Date().getFullYear());
  if (!session.cabinetId || !isObjectId(clientId)) return NextResponse.json({ error: "clientId requis." }, { status: 400 });

  const clients = await prismaSystem.client.findMany({ where: { cabinetId: session.cabinetId }, select: { id: true, sector: true }, take: 3000 });
  const cible = clients.find((c) => c.id === clientId);
  if (!cible) return NextResponse.json({ error: "Dossier introuvable." }, { status: 404 });

  const lignes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId: session.cabinetId, status: { not: "REJECTED" } },
    select: { clientId: true, date: true, debitCompte: true, creditCompte: true, montant: true },
    take: 300_000,
  });
  const parClient = new Map<string, Flux[]>();
  for (const l of lignes) {
    const d = normaliserDateISO(l.date);
    if (!d?.startsWith(exercice)) continue;
    const t = parClient.get(l.clientId) ?? [];
    t.push(l);
    parClient.set(l.clientId, t);
  }
  const ratios = new Map<string, Ratios>();
  for (const [id, flux] of parClient) { const r = ratiosDepuisFlux(flux); if (r.chiffreAffaires > 0) ratios.set(id, r); }
  const r = ratios.get(clientId);
  if (!r) return NextResponse.json({ error: `Pas de chiffre d'affaires comptabilisé pour ce dossier en ${exercice}.` }, { status: 404 });

  const norm = (s: string | null) => (s ?? "").trim().toLowerCase();
  const memeSecteur = clients.filter((c) => c.id !== clientId && cible.sector && norm(c.sector) === norm(cible.sector) && ratios.has(c.id)).map((c) => ratios.get(c.id)!);
  const portefeuille = clients.filter((c) => c.id !== clientId && ratios.has(c.id)).map((c) => ratios.get(c.id)!);
  const parSecteur = memeSecteur.length >= 3;
  return NextResponse.json({
    exercice, secteur: cible.sector, reference: parSecteur ? "secteur" : "portefeuille", pairs: parSecteur ? memeSecteur.length : portefeuille.length,
    ratios: r, positions: positionner(r, parSecteur ? memeSecteur : portefeuille),
  });
}
