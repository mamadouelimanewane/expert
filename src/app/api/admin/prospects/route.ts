import { NextResponse } from "next/server";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { z } from "zod";
import { creerCabinetEssai } from "@/lib/saas/cabinet-essai";
import { journaliser } from "@/lib/securite/connexion";

// Demandes d'essai, pour le suivi commercial (opérateurs de la plateforme).
export async function GET() {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  const demandes = await prismaSystem.demandeEssai.findMany({ orderBy: { createdAt: "desc" }, take: 1000, select: { id: true, name: true, email: true, cabinet: true, message: true, offer: true, createdAt: true, expiresAt: true, statut: true, notes: true, emailConfirmeLe: true, cabinetConvertiId: true, convertieLe: true, relanceeLe: true } });
  const parStatut = (s: string) => demandes.filter((d) => (d.statut ?? "NOUVELLE") === s).length;
  return NextResponse.json({ demandes, compteurs: { NOUVELLE: parStatut("NOUVELLE"), CONTACTEE: parStatut("CONTACTEE"), CONVERTIE: parStatut("CONVERTIE"), ABANDONNEE: parStatut("ABANDONNEE") } });
}

const nouveau = z.object({
  cabinet: z.string().trim().min(2).max(120),
  prenom: z.string().trim().min(1).max(60),
  nom: z.string().trim().max(60).default(""),
  email: z.string().trim().email().max(200),
  pays: z.string().trim().length(2).optional(),
  avecDemo: z.boolean().default(true),
});

// Le remplissage des dossiers de démonstration peut prendre une à deux minutes.
export const maxDuration = 300;

// Création directe d'un cabinet d'essai pour un confrère (sans demande déposée) : son propre cabinet, ses propres
// données, et une invitation par e-mail pour choisir son mot de passe.
export async function POST(req: Request) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const p = nouveau.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Requête invalide." }, { status: 400 });
  const r = await creerCabinetEssai({ ...p.data, pays: p.data.pays?.toUpperCase(), avecDemo: p.data.avecDemo ? "GOLD" : undefined });
  if ("erreur" in r) return NextResponse.json({ error: r.erreur }, { status: 409 });
  await journaliser("CABINET_ESSAI_CREE", p.data.email.toLowerCase(), { cabinetId: r.cabinet.id, userId: session.id });
  return NextResponse.json({ ok: true, ...r });
}
