import { NextResponse } from "next/server";
import { rattacherParrain } from "@/lib/commercial/pilotage-serveur";
import { ESSAI_CABINET_JOURS } from "@/lib/trial-duration";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prismaSystem } from "@/lib/prisma";
import { requireOperateur } from "@/lib/securite/operateur";
import { creerJeton, envoyerLien, lienDefinition } from "@/lib/securite/jetons-compte";
import { journaliser } from "@/lib/securite/connexion";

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

const slugDe = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "cabinet";

// Conversion : crée le cabinet (essai de ESSAI_CABINET_JOURS jours) et invite le demandeur comme administrateur. Il choisit son mot de passe.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { session, denied } = await requireOperateur();
  if (denied) return denied;
  const { id } = await params;
  const d = await prismaSystem.demandeEssai.findUnique({ where: { id } });
  if (!d) return NextResponse.json({ error: "Demande introuvable." }, { status: 404 });
  if (d.statut === "CONVERTIE") return NextResponse.json({ error: "Demande déjà convertie." }, { status: 409 });
  const email = d.email.toLowerCase();
  if (await prismaSystem.user.findUnique({ where: { email }, select: { id: true } })) return NextResponse.json({ error: "Un compte existe déjà avec cette adresse : rattachez-le à la main." }, { status: 409 });
  let slug = slugDe(d.cabinet);
  for (let i = 2; await prismaSystem.cabinet.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${slugDe(d.cabinet)}-${i}`;
  const cabinet = await prismaSystem.cabinet.create({ data: { nom: d.cabinet, slug, statut: "TRIAL", trialExpiresAt: new Date(Date.now() + ESSAI_CABINET_JOURS * 86_400_000), email } });
  const [prenom, ...reste] = d.name.trim().split(/\s+/);
  const user = await prismaSystem.user.create({ data: { firstName: prenom || d.name, lastName: reste.join(" ") || "-", email, role: "ADMIN", isActive: false, cabinetId: cabinet.id, password: await bcrypt.hash(randomBytes(24).toString("base64url"), 12) } });
  const jeton = await creerJeton(user.id, "INVITATION");
  let envoye = true;
  try { await envoyerLien(email, prenom || d.name, jeton, "INVITATION", cabinet.nom); } catch { envoye = false; }
  await prismaSystem.demandeEssai.update({ where: { id }, data: { statut: "CONVERTIE", cabinetConvertiId: cabinet.id, convertieLe: new Date() } });
  await rattacherParrain(cabinet.id, d.codeParrainage).catch(() => undefined);
  await journaliser("PROSPECT_CONVERTI", email, { cabinetId: cabinet.id, userId: session.id });
  return NextResponse.json({ ok: true, cabinet: { id: cabinet.id, slug, nom: cabinet.nom }, envoye, lien: envoye ? undefined : lienDefinition(jeton) });
}
