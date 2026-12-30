import { createHash } from "crypto";
import { prismaSystem } from "@/lib/prisma";
import { normaliserDateISO } from "@/lib/validation";
import { ratiosDepuisFlux, type Flux, type Ratios } from "./portefeuille";

/** Ratios de chaque dossier du cabinet ayant un chiffre d'affaires comptabilisé sur l'exercice. */
export async function ratiosPortefeuille(cabinetId: string, exercice: string) {
  const clients = await prismaSystem.client.findMany({ where: { cabinetId }, select: { id: true, sector: true, country: true }, take: 3000 });
  const lignes = await prismaSystem.tpeJournal.findMany({
    where: { cabinetId, status: { not: "REJECTED" } },
    select: { clientId: true, date: true, debitCompte: true, creditCompte: true, montant: true },
    take: 300_000,
  });
  const parClient = new Map<string, Flux[]>();
  for (const l of lignes) {
    if (!normaliserDateISO(l.date)?.startsWith(exercice)) continue;
    const t = parClient.get(l.clientId) ?? [];
    t.push(l);
    parClient.set(l.clientId, t);
  }
  const ratios = new Map<string, Ratios>();
  for (const [id, flux] of parClient) { const r = ratiosDepuisFlux(flux); if (r.chiffreAffaires > 0) ratios.set(id, r); }
  return { clients, ratios };
}

export const normSecteur = (s: string | null | undefined) => (s ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function trancheCA(ca: number) {
  if (ca < 50_000_000) return "< 50 M";
  if (ca < 250_000_000) return "50–250 M";
  if (ca < 1_000_000_000) return "250 M – 1 Md";
  if (ca < 5_000_000_000) return "1–5 Md";
  return "> 5 Md";
}

export const SEUIL_CABINETS = 5;
export const SEUIL_DOSSIERS = 10;

/** Remplace les contributions du cabinet pour l'exercice (dossiers avec secteur renseigné). */
export async function contribuer(cabinetId: string, exercice: string) {
  const { clients, ratios } = await ratiosPortefeuille(cabinetId, exercice);
  await prismaSystem.ratiosAnonymes.deleteMany({ where: { cabinetId, exercice } });
  const lignes = clients.filter((c) => ratios.has(c.id) && normSecteur(c.sector)).map((c) => {
    const r = ratios.get(c.id)!;
    const { chiffreAffaires, ...sansMontant } = r;
    return {
      cabinetId, exercice, secteur: normSecteur(c.sector), pays: (c.country || "").toUpperCase().slice(0, 2),
      empreinte: createHash("sha256").update(`c360-bench:${c.id}`).digest("hex").slice(0, 32),
      trancheCA: trancheCA(chiffreAffaires), ratios: sansMontant,
    };
  });
  if (lignes.length) await prismaSystem.ratiosAnonymes.createMany({ data: lignes });
  return lignes.length;
}
