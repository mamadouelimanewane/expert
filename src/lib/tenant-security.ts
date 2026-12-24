import { estApiPubliqueCompte, estPagePubliqueCompte } from "./pages-publiques";
/** Shared fail-closed rules for routes that depend on tenant-owned data. */

const OBJECT_ID = /^[a-f0-9]{24}$/i;

export function isObjectId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID.test(value);
}

export function isTenantPublicPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/tarifs" ||
    pathname === "/partenaires" ||
    pathname === "/securite" ||
    pathname === "/outils" ||
    pathname === "/developpeurs" ||
    pathname === "/decouvrir" ||
    pathname === "/abonnement" ||
    pathname === "/mes-espaces" ||
    pathname === "/tableau-de-bord-essai" ||
    pathname.startsWith("/espace/") ||
    pathname === "/api/catalogue/essai" ||
    pathname === "/api/catalogue/demande-essai" ||
    pathname === "/api/catalogue/confirmer-essai" ||
    pathname === "/cabinet-indisponible" ||
    estPagePubliqueCompte(pathname) ||
    estApiPubliqueCompte(pathname) ||
    // Pages et API des tiers externes (signataires, banques et clients circularisés) : jeton de 64 caractères.
    pathname.startsWith("/externe/") ||
    pathname.startsWith("/api/externe/") ||
    // API publique v1 : authentifiée par clé d'API (le cabinet vient de la clé).
    pathname.startsWith("/api/v1/") ||
    // Serveur MCP : authentifié par clé d'API (le cabinet vient de la clé), sans session.
    pathname === "/api/mcp" ||
    // Notifications Versus : jeton secret + contre-vérification du statut auprès de Versus.
    pathname === "/api/payments/versus/webhook" ||
    // Tâches planifiées et webhooks machine : chaque route s'authentifie (secret) et filtre par cabinet explicitement.
    pathname.startsWith("/api/webhooks/") ||
    pathname === "/api/health" ||
    pathname.startsWith("/api/auth") ||
    pathname === "/portal" || pathname.startsWith("/portal/") ||
    pathname === "/onboarding/digital" ||
    pathname === "/api/portal" || pathname.startsWith("/api/portal/")
  );
}

export type TenantGateDecision =
  | { allowed: true }
  | { allowed: false; reason: "isolation_not_ready" | "tenant_context_missing" };

/**
 * Decide whether the request may reach a tenant-backed route. HTTP callers
 * still choose the response shape (503 for a closed rollout, 403 for a stale
 * session); keeping the decision pure makes the security boundary testable.
 */
export function decideTenantGate(input: {
  pathname: string;
  isolationReady: boolean;
  hasTenantContext: boolean;
}): TenantGateDecision {
  if (isTenantPublicPath(input.pathname)) return { allowed: true };
  if (!input.isolationReady) return { allowed: false, reason: "isolation_not_ready" };
  if (!input.hasTenantContext) return { allowed: false, reason: "tenant_context_missing" };
  return { allowed: true };
}

export function tenantIsolationIsReady(value: string | undefined): boolean {
  return value === "true";
}
