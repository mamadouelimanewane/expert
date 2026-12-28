import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prismaSystem } from "@/lib/prisma";
import { ESSAI_CABINET_JOURS } from "@/lib/trial-duration";
import { creerJeton, envoyerLien, lienDefinition } from "@/lib/securite/jetons-compte";

export const slugDe = (nom: string) => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "cabinet";

async function slugLibre(nom: string) {
  let slug = slugDe(nom);
  for (let i = 2; await prismaSystem.cabinet.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${slugDe(nom)}-${i}`;
  return slug;
}

/**
 * Crée un cabinet d'essai (ESSAI_CABINET_JOURS jours) avec son administrateur, inactif jusqu'à ce qu'il choisisse
 * son mot de passe par le lien d'invitation. Chaque confrère a ainsi ses propres données, jamais celles des autres.
 */
export async function creerCabinetEssai(p: { cabinet: string; prenom: string; nom: string; email: string; pays?: string }) {
  const email = p.email.trim().toLowerCase();
  if (await prismaSystem.user.findUnique({ where: { email }, select: { id: true } })) return { erreur: "Un compte existe déjà avec cette adresse : rattachez-le à la main." as const };
  const slug = await slugLibre(p.cabinet);
  const cabinet = await prismaSystem.cabinet.create({ data: { nom: p.cabinet.trim(), slug, statut: "TRIAL", trialExpiresAt: new Date(Date.now() + ESSAI_CABINET_JOURS * 86_400_000), email, ...(p.pays ? { pays: p.pays } : {}) } });
  const user = await prismaSystem.user.create({ data: { firstName: p.prenom.trim(), lastName: p.nom.trim() || "-", email, role: "ADMIN", isActive: false, cabinetId: cabinet.id, password: await bcrypt.hash(randomBytes(24).toString("base64url"), 12) } });
  const jeton = await creerJeton(user.id, "INVITATION");
  let envoye = true;
  try { await envoyerLien(email, p.prenom.trim(), jeton, "INVITATION", cabinet.nom); } catch { envoye = false; }
  return { cabinet: { id: cabinet.id, slug, nom: cabinet.nom }, envoye, lien: envoye ? undefined : lienDefinition(jeton) };
}

export const SLUG_PLATEFORME = "plateforme-operateurs";

/**
 * Sort un compte opérateur du cabinet où il se trouve (en phase de test, le cabinet de démonstration, ouvert à
 * tous) pour le placer dans un cabinet « Plateforme » qui ne contient que des opérateurs. Les sessions ouvertes
 * sont révoquées : l'opérateur se reconnecte.
 */
export async function isolerCompteOperateur(userId: string) {
  let cab = await prismaSystem.cabinet.findUnique({ where: { slug: SLUG_PLATEFORME }, select: { id: true } });
  if (!cab) cab = await prismaSystem.cabinet.create({ data: { nom: "Plateforme Cabinet 360 (opérateurs)", slug: SLUG_PLATEFORME, statut: "ACTIVE", plan: "ENTERPRISE", maxDossiers: 0, maxCollaborateurs: 20 }, select: { id: true } });
  const u = await prismaSystem.user.findUnique({ where: { id: userId }, select: { cabinetId: true } });
  if (u?.cabinetId === cab.id) return { deja: true, cabinetId: cab.id, ancien: u.cabinetId };
  await prismaSystem.user.update({ where: { id: userId }, data: { cabinetId: cab.id, role: "ADMIN", sessionsRevoqueesLe: new Date() } });
  return { deja: false, cabinetId: cab.id, ancien: u?.cabinetId ?? null };
}
