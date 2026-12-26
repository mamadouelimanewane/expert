import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { niveauOperateurSession } from "@/lib/ia/compteur";

/**
 * Actions de plateforme (tous les cabinets) : réservées aux opérateurs listés dans PLATEFORME_ADMINS.
 * Le rôle ADMIN d'un cabinet ne suffit jamais : il ne vaut que pour son propre cabinet.
 * Avec { lecture: true }, les opérateurs du support (PLATEFORME_SUPPORT) sont aussi admis :
 * consultation du back-office et traitement des tickets, sans action sur les cabinets.
 */
export async function requireOperateur(options: { lecture?: boolean } = {}) {
  const { session, denied } = await requireStaff();
  if (denied) return { session: null, niveau: null, denied };
  const niveau = niveauOperateurSession(session);
  if (niveau === "admin" || (niveau === "support" && options.lecture)) return { session, niveau, denied: null };
  const message = niveau === "support" ? "Action réservée aux administrateurs de la plateforme (PLATEFORME_ADMINS) : votre compte est un compte support." : "Réservé aux opérateurs de la plateforme (PLATEFORME_ADMINS).";
  return { session: null, niveau: null, denied: NextResponse.json({ error: message }, { status: 403 }) };
}
