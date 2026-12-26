import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/api-auth";
import { estOperateurSession } from "@/lib/ia/compteur";

/**
 * Actions de plateforme (tous les cabinets) : réservées aux opérateurs listés dans PLATEFORME_ADMINS.
 * Le rôle ADMIN d'un cabinet ne suffit jamais : il ne vaut que pour son propre cabinet.
 */
export async function requireOperateur() {
  const { session, denied } = await requireStaff();
  if (denied) return { session: null, denied };
  if (!estOperateurSession(session)) return { session: null, denied: NextResponse.json({ error: "Réservé aux opérateurs de la plateforme (PLATEFORME_ADMINS)." }, { status: 403 }) };
  return { session, denied: null };
}
