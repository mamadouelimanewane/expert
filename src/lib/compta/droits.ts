// Droits par dossier : qui peut saisir, valider, clôturer ; séparation des tâches (le valideur n'est pas l'auteur).
// Une liste vide laisse la règle par rôle s'appliquer. Un administrateur garde toujours la main.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type Droits = { saisie: string[]; validation: string[]; cloture: string[]; separationTaches: boolean; validationDeuxNiveaux: boolean };
export type ActionDroit = "saisie" | "validation" | "cloture";
export const DROITS_VIDES: Droits = { saisie: [], validation: [], cloture: [], separationTaches: false, validationDeuxNiveaux: false };
const LIBELLE: Record<ActionDroit, string> = { saisie: "saisir dans ce dossier", validation: "valider les écritures de ce dossier", cloture: "clôturer ce dossier" };

export function lireDroits(json: unknown): Droits {
  const d = (json ?? {}) as Partial<Droits>;
  const liste = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
  return { saisie: liste(d.saisie), validation: liste(d.validation), cloture: liste(d.cloture), separationTaches: d.separationTaches === true, validationDeuxNiveaux: d.validationDeuxNiveaux === true };
}

/** Règle pure : null si permis, sinon le motif du refus. */
export function motifRefus(d: Droits, user: { id: string; role: string }, action: ActionDroit, auteurId?: string | null): string | null {
  if (user.role === "ADMIN") return null;
  const liste = d[action];
  if (liste.length && !liste.includes(user.id)) return `Vous n'êtes pas habilité à ${LIBELLE[action]}.`;
  if (action === "validation" && d.validationDeuxNiveaux && user.role !== "EXPERT") return "Validation à deux niveaux : soumettez l'écriture, un expert la valide.";
  if (action === "validation" && d.separationTaches && auteurId && auteurId === user.id) return "Séparation des tâches : une autre personne que l'auteur doit valider cette écriture.";
  return null;
}

export async function droitsDossier(clientId: string): Promise<Droits> {
  const p = await prisma.parametresCompta.findFirst({ where: { clientId }, select: { droits: true } });
  return lireDroits(p?.droits);
}

/** Auteur d'une écriture : trace de création de la piste d'audit. */
export async function auteurEcriture(ecritureId: string): Promise<string | null> {
  const h = await prisma.historiqueEcriture.findFirst({ where: { ecritureId, action: "CREATION" }, select: { parId: true }, orderBy: { createdAt: "asc" } });
  return h?.parId ?? null;
}

/** Contrôle prêt à l'emploi dans une route : renvoie la réponse 403 ou null. */
export async function refuserSiNonHabilite(clientId: string, user: { id: string; role: string }, action: ActionDroit, ecritureId?: string): Promise<NextResponse | null> {
  const d = await droitsDossier(clientId);
  const auteur = action === "validation" && d.separationTaches && ecritureId ? await auteurEcriture(ecritureId) : null;
  const m = motifRefus(d, user, action, auteur);
  return m ? NextResponse.json({ error: m }, { status: 403 }) : null;
}
