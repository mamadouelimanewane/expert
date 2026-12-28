import { NextResponse } from "next/server";
import { rattacherParrain } from "@/lib/commercial/pilotage-serveur";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { creerCabinetEssai } from "@/lib/saas/cabinet-essai";
import { journaliser } from "@/lib/securite/connexion";

export const maxDuration = 300;

const maj = z.object({ statut: z.enum(["NOUVELLE", "CONTACTEE", "ABANDONNEE"]).optional(), notes: z.string().max(4000).nullable().optional(), relancee: z.boolean().optional() });

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { denied } = await requireOperateur();
  if (denied) return denied;
  const { id } = await params;
  const p = maj.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message }, { status: 400 });
  const d = await prismaSystem.demandeEssai.findUnique({ where: { id }, select: { statut: true } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (d.statut === "CONVERTIE" && p.data.statut) return NextResponse.json({ error: "Demande déjà convertie en cabinet." }, { status: 409 });
  await prismaSystem.demandeEssai.update({ where: { id }, data: { ...(p.data.statut ? { statut: p.data.statut } : {}), ...(p.data.notes !== undefined ? { notes: p.data.notes } : {}), ...(p.data.relancee ? { relanceeLe: new Date(), statut: d.statut === "NOUVELLE" || !d.statut ? "CONTACTEE" : d.statut } : {}) } });
  return NextResponse.json({ ok: true });
}


// Conversion : crée le cabinet (essai de ESSAI_CABINET_JOURS jours) et invite le demandeur comme administrateur. Il choisit son mot de passe.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const { id } = await params;
  const d = await prismaSystem.demandeEssai.findUnique({ where: { id } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (d.statut === "CONVERTIE") return NextResponse.json({ error: "Demande déjà convertie." }, { status: 409 });
  const [prenom, ...reste] = d.name.trim().split(/\s+/);
  const r = await creerCabinetEssai({ cabinet: d.cabinet, prenom: prenom || d.name, nom: reste.join(" "), email: d.email, avecDemo: "GOLD" });
  if ("erreur" in r) return NextResponse.json({ error: r.erreur }, { status: 409 });
  const { cabinet, envoye, lien } = r;
  const email = d.email.toLowerCase();
  await prismaSystem.demandeEssai.update({ where: { id }, data: { statut: "CONVERTIE", cabinetConvertiId: cabinet.id, convertieLe: new Date() } });
  await rattacherParrain(cabinet.id, d.codeParrainage).catch(() => undefined);
  await journaliser("PROSPECT_CONVERTI", email, { cabinetId: cabinet.id, userId: session.id });
  return NextResponse.json({ ok: true, cabinet, envoye, lien });
}
