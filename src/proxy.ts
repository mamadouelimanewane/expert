import { PHASE_TEST } from "@/lib/phase-test";
import { redirectionDoubleAuth } from "@/lib/securite/regles";
import { API_PUBLIQUES_COMPTE, estPagePubliqueCompte } from "@/lib/pages-publiques";
import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { CHEMIN_PIEGE, PAGE_TROP_DE_PAGES, estNavigationEcran, estPageVitrine, plafondsEcrans, refuserRobot } from "@/lib/securite/anti-aspiration";
import { construireCsp, genererNonce, permissionsPolicy } from "@/lib/csp";
import { decideTenantGate, isObjectId, isTenantPublicPath, tenantIsolationIsReady } from "@/lib/tenant-security";

// ── User-Agents de bots connus à bloquer ──────────────────────────────────
const BOT_UA_PATTERNS = [
  /curl\//i,
  /wget\//i,
  /python-requests/i,
  /python-urllib/i,
  /scrapy/i,
  /httpx/i,
  /go-http-client/i,
  /java\/\d/i,
  /libwww-perl/i,
  /mechanize/i,
  /axios\/\d/i,          // scraping scripts Node.js
  /node-fetch/i,
  /okhttp/i,
  /aiohttp/i,
  /masscan/i,
  /zgrab/i,
  /nuclei/i,
  /sqlmap/i,
  /nikto/i,
  /nmap/i,
  /dirbuster/i,
  /semrushbot/i,
  /ahrefsbot/i,
  /dotbot/i,
  /mj12bot/i,
  /petalbot/i,
];

// ── Routes protégées par rate limiting ────────────────────────────────────
// /api/auth/callback/credentials = endpoint login NextAuth
const RATE_LIMITED_PATHS = [
  { path: "/api/auth/callback/credentials", limit: 8,  window: 60  }, // 8 tentatives/min
  { path: "/api/auth/signin",               limit: 8,  window: 60  },
  { path: "/api/",                          limit: 120, window: 60  }, // API générale 120 req/min
];

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

function isBotUserAgent(ua: string | null): boolean {
  if (!ua) return true; // pas d'UA = bot probable
  return BOT_UA_PATTERNS.some((pattern) => pattern.test(ua));
}

function botResponse(reason: string) {
  return new NextResponse(
    JSON.stringify({ error: "Forbidden", reason }),
    {
      status: 403,
      headers: {
        "Content-Type": "application/json",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    }
  );
}

function addSecurityHeaders(response: NextResponse, nonce?: string): NextResponse {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  // CSP avec nonce : next.config.ts porte une politique de repli (sans nonce)
  // pour les réponses qui ne passent pas par ce middleware ; celle-ci, plus
  // stricte, la remplace pour toutes les pages servies ici.
  if (nonce) response.headers.set("Content-Security-Policy", construireCsp(nonce));
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", permissionsPolicy());
  return response;
}

// ── Routes /api/ avec leur propre mécanisme d'authentification ────────────
// (pas de session NextAuth attendue) :
//  - /api/health          : health check public (Vercel)
//  - /api/auth            : endpoints internes NextAuth
//  - /api/portal          : portail client, authentifié par portalToken opaque
//  - /api/payments/webhook, /api/webhooks : webhooks providers (signature/verify_token)
const NO_SESSION_API_PREFIXES = [
  "/api/health",
  "/api/auth",          // NextAuth + route /api/auth/register (inscription essai)
  "/api/portal",
  "/api/payments/webhook",
  "/api/webhooks",
  "/api/externe",      // Signataires et tiers circularisés : jeton de la demande
  "/api/v1",           // API publique : clé d'API, contrôlée dans chaque route
  CHEMIN_PIEGE,        // Lien piège anti-aspiration : journalise le robot qui le suit
  ...API_PUBLIQUES_COMPTE, // Mot de passe oublié, invitation, remontée d'erreurs
];

function isNoSessionApiRoute(pathname: string): boolean {
  return NO_SESSION_API_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );
}

// ── Contrôle de rôle par préfixe de route API ──────────────────────────────
// Toute route /api/ non exclue ci-dessus doit être appelée par un utilisateur
// staff authentifié. STAFF_ROLES s'applique par défaut ; ROLE_RULES permet de
// restreindre davantage certains préfixes (ex: /api/admin → ADMIN uniquement).
const STAFF_ROLES = ["ADMIN", "EXPERT", "COLLABORATOR", "ASSISTANT"];
// Fail closed by default. Enable only after tenant backfill and verification.
const TENANT_DATA_ISOLATION_READY = tenantIsolationIsReady(process.env.TENANT_DATA_ISOLATION_READY);

const ROLE_RULES: { prefix: string; roles: string[] }[] = [
  { prefix: "/api/admin", roles: ["ADMIN"] },
  { prefix: "/api/seed", roles: ["ADMIN"] },
];

function requiredRolesFor(pathname: string): string[] {
  for (const rule of ROLE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(rule.prefix + "/")) {
      return rule.roles;
    }
  }
  return STAFF_ROLES;
}

export default withAuth(
  async function middleware(req) {
    const { token } = req.nextauth;
    const pathname = req.nextUrl.pathname;
    // Nonce CSP propre à cette requête : Next.js le lit dans l'en-tête
    // Content-Security-Policy de la REQUÊTE pour l'apposer sur ses propres
    // <script> (hydratation, chunks) — il faut donc le transmettre en amont
    // ET le renvoyer dans la réponse.
    const nonce = genererNonce();
    const enTetesRequete = new Headers(req.headers);
    enTetesRequete.set("x-nonce", nonce);
    enTetesRequete.set("Content-Security-Policy", construireCsp(nonce));
    // Never trust client-supplied tenant context. The signed NextAuth token is
    // the only source for cabinetId; overwrite both internal headers here.
    enTetesRequete.delete("x-c360-cabinet-id");
    enTetesRequete.delete("x-c360-user-id");
    enTetesRequete.delete("x-c360-role");
    enTetesRequete.delete("x-c360-request-id");
    enTetesRequete.delete("x-c360-context");
    enTetesRequete.delete("x-c360-session-iat");
    if (typeof token?.iat === "number") enTetesRequete.set("x-c360-session-iat", String(token.iat));
    if (isObjectId(token?.cabinetId)) {
      enTetesRequete.set("x-c360-cabinet-id", token.cabinetId);
    }
    if (isObjectId(token?.id)) {
      enTetesRequete.set("x-c360-user-id", token.id);
    }
    if (typeof token?.role === "string" && STAFF_ROLES.includes(token.role as (typeof STAFF_ROLES)[number])) {
      enTetesRequete.set("x-c360-role", token.role);
    }
    enTetesRequete.set("x-c360-request-id", nonce);
    if (pathname.startsWith("/api/auth")) enTetesRequete.set("x-c360-context", "auth");
    else if (pathname === "/api/health") enTetesRequete.set("x-c360-context", "health");
    const ip = getClientIp(req);
    const ua = req.headers.get("user-agent");
    const method = req.method;

    // ── MODE TEST : bypass du tenant gate ──────────────────────────────────
    // Pendant la phase de test, le cloisonnement strict est désactivé pour que
    // les testeurs puissent naviguer librement sur toutes les interfaces.
    // Après la phase de test : basculer IS_TEST_PHASE à false pour réactiver
    // l'étanchéité multi-tenant complète.
    const IS_TEST_PHASE = PHASE_TEST;
    if (IS_TEST_PHASE || process.env.TEST_MODE === "true") {
      // Même en phase de test, une API métier exige une session : un appel anonyme n'est jamais servi.
      if (pathname.startsWith("/api/") && !token && !isNoSessionApiRoute(pathname) && !isTenantPublicPath(pathname)) {
        return addSecurityHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), nonce);
      }
      const resp = NextResponse.next({ request: { headers: enTetesRequete } });
      return addSecurityHeaders(resp, nonce);
    }

    // No route with access to business data is safe to serve until ownership
    // has been migrated and every read/write path is tenant-scoped. This also
    // covers portal tokens and machine webhooks, which do not carry staff JWTs.
    const tenantGate = decideTenantGate({
      pathname,
      isolationReady: TENANT_DATA_ISOLATION_READY,
      hasTenantContext:
        enTetesRequete.has("x-c360-cabinet-id") &&
        enTetesRequete.has("x-c360-user-id") &&
        enTetesRequete.has("x-c360-role"),
    });
    if (!tenantGate.allowed && tenantGate.reason === "isolation_not_ready") {
      if (pathname.startsWith("/api/")) {
        return addSecurityHeaders(
          NextResponse.json(
            { error: "Espace temporairement suspendu pendant la sécurisation de son cloisonnement." },
            { status: 503 }
          ),
          nonce
        );
      }
      return addSecurityHeaders(
        NextResponse.redirect(new URL("/cabinet-indisponible", req.url)),
        nonce
      );
    }

    if (
      !tenantGate.allowed && tenantGate.reason === "tenant_context_missing"
    ) {
      if (pathname.startsWith("/api/")) {
        return addSecurityHeaders(
          NextResponse.json({ error: "Aucun cabinet valide n'est associé à cette session." }, { status: 403 }),
          nonce,
        );
      }
      return addSecurityHeaders(NextResponse.redirect(new URL("/login", req.url)), nonce);
    }

    // ── 1. DÉTECTION BOT USER-AGENT ────────────────────────────────────────
    // Exclure les routes NextAuth internes (_next, api/auth/session…)
    // On bloque sur les routes sensibles uniquement pour ne pas casser l'infra
    const isSensitiveRoute =
      pathname.startsWith("/api/") ||
      pathname === "/login" ||
      pathname === "/";

    // Les webhooks entrants sont des appels machine à machine : ils sont
    // authentifiés par signature HMAC, contrôle bien plus fort qu'un
    // User-Agent. Or `isBotUserAgent` considère bot toute requête SANS UA, et
    // plusieurs fournisseurs de paiement n'en envoient pas : leur notification
    // était rejetée en 403 avant même d'atteindre la vérification de signature,
    // sans trace exploitable — un paiement encaissé, une facture jamais soldée.
    // Le filtre UA ne doit donc pas s'appliquer ici.
    const isWebhookEntrant =
      pathname.startsWith("/api/webhooks/") ||
      pathname === "/api/payments/webhook" ||
      pathname === "/api/payments/versus/webhook" ||
      // Clients MCP (assistants d'IA) : appels machine authentifiés par clé d'API.
      pathname === "/api/mcp";

    if (isSensitiveRoute && !isWebhookEntrant && method === "POST" && isBotUserAgent(ua)) {
      return botResponse("bot_user_agent");
    }

    // ── 1 bis. ANTI-ASPIRATION ────────────────────────────────────────────
    // Robots déclarés : refusés sur les écrans de l'application (le lien piège
    // reste joignable pour être journalisé).
    if (pathname !== CHEMIN_PIEGE) {
      const refusRobot = refuserRobot(pathname, ua);
      if (refusRobot) return botResponse(refusRobot);
    }
    // Plafond d'écrans ouverts par minute et par heure, plus bas en démonstration.
    if (token && method === "GET" && !estPageVitrine(pathname) && estNavigationEcran(pathname, req.headers)) {
      const demonstration = (token as { authReelle?: unknown }).authReelle !== true;
      // Les visiteurs de la démonstration partagent un même compte : on les distingue par adresse.
      const qui = !demonstration && isObjectId(token.id) ? `u:${token.id}` : `ip:${ip}`;
      const p = plafondsEcrans(demonstration);
      for (const [nom, regle] of [["m", p.minute], ["h", p.heure]] as const) {
        const r = await rateLimit(`rl:ecrans:${nom}:${qui}`, regle.limite, regle.fenetre, { repliMemoire: true });
        if (!r.success) {
          console.warn(`[anti-aspiration] plafond d'écrans atteint (${nom}) pour ${qui}`);
          return addSecurityHeaders(new NextResponse(PAGE_TROP_DE_PAGES, { status: 429, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": String(regle.fenetre === 60 ? 60 : 600) } }), nonce);
        }
      }
    }

    // ── 2. RATE LIMITING ───────────────────────────────────────────────────
    for (const rule of RATE_LIMITED_PATHS) {
      if (pathname.startsWith(rule.path)) {
        const key = `rl:${rule.path}:${ip}`;
        const result = await rateLimit(key, rule.limit, rule.window);
        if (!result.success) {
          const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
          if (result.backend === "indisponible") {
            return addSecurityHeaders(
              NextResponse.json(
                { error: "Service de limitation de débit indisponible. Réessayez plus tard." },
                { status: 503, headers: { "Retry-After": String(retryAfter) } },
              ),
              nonce,
            );
          }
          const resp = new NextResponse(
            JSON.stringify({
              error: "Too Many Requests",
              retryAfter,
            }),
            {
              status: 429,
              headers: {
                "Content-Type": "application/json",
                "Retry-After": String(retryAfter),
                "X-RateLimit-Limit": String(rule.limit),
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": String(result.resetAt),
              },
            }
          );
          return addSecurityHeaders(resp, nonce);
        }
        break;
      }
    }

    // ── 2 bis. DOUBLE AUTHENTIFICATION OBLIGATOIRE POUR LES ADMINISTRATEURS ──
    const doubleAuth = redirectionDoubleAuth(token as { a2faManquante?: unknown } | null, pathname);
    if (doubleAuth === "api") {
      return addSecurityHeaders(NextResponse.json({ error: "Activez la double authentification pour continuer." }, { status: 403 }), nonce);
    }
    if (doubleAuth === "page") {
      return addSecurityHeaders(NextResponse.redirect(new URL("/settings/double-authentification", req.url)), nonce);
    }

    // ── 3. LOGIQUE AUTHENTIFICATION EXISTANTE ──────────────────────────────
    if ((pathname === "/login" || pathname === "/") && token) {
      if (pathname === "/login" && (token.cabinetId || token.scopeVersion !== 1)) {
        return addSecurityHeaders(NextResponse.next(), nonce);
      }
      const role = token.role as string;
      const dest = role === "EXPERT" || role === "ADMIN"
        ? "/dashboard"
        : "/comptabilite/production";
      const resp = NextResponse.redirect(new URL(dest, req.url));
      return addSecurityHeaders(resp, nonce);
    }

    if (pathname.startsWith("/api/") && !isNoSessionApiRoute(pathname)) {
      if (!token) {
        const resp = NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        return addSecurityHeaders(resp, nonce);
      }

      const role = token.role as string | undefined;
      const allowedRoles = requiredRolesFor(pathname);
      if (!role || !allowedRoles.includes(role)) {
        const resp = NextResponse.json({ error: "Forbidden" }, { status: 403 });
        return addSecurityHeaders(resp, nonce);
      }
    }

    const resp = NextResponse.next({ request: { headers: enTetesRequete } });
    return addSecurityHeaders(resp, nonce);
  },
  {
    callbacks: {
      authorized({ req, token }) {
        const { pathname } = req.nextUrl;
        if (
          pathname === "/login" ||
          pathname === "/" ||
          pathname === "/decouvrir" ||
          pathname === "/abonnement" ||
          pathname === "/mes-espaces" ||
          pathname === "/tableau-de-bord-essai" ||
          pathname.startsWith("/espace/") ||
          pathname === "/api/catalogue/essai" ||
          pathname === "/api/catalogue/demande-essai" ||
          pathname === "/api/catalogue/confirmer-essai" ||
          pathname === "/cabinet-indisponible" ||
          pathname === "/tarifs" ||
          pathname === "/partenaires" ||
          pathname === "/securite" ||
          pathname === "/outils" ||
          pathname === "/developpeurs" ||
          estPagePubliqueCompte(pathname) ||
          pathname.startsWith("/externe/") ||
          pathname === "/onboarding/digital" ||
          pathname === "/api/health" ||
          pathname.startsWith("/api/auth")
        ) {
          return true;
        }
        if (pathname.startsWith("/api/")) {
          return true;
        }
        // Le portail client (/portal/*) n'est jamais authentifié par session
        // NextAuth : chaque page y lit son propre ?token=/[token] et appelle
        // /api/portal/[token] (déjà exempté ci-dessus), exactement comme
        // AppShell le traite déjà en route publique (isPublicRoute inclut
        // startsWith("/portal")). Sans cette exception, un client externe
        // sans identifiants staff — le seul public visé par ce lien — était
        // systématiquement rejeté vers /login : le portail client était
        // entièrement inaccessible à ses utilisateurs réels.
        if (pathname.startsWith("/portal")) {
          return true;
        }
        return Boolean(token && STAFF_ROLES.includes(token.role as (typeof STAFF_ROLES)[number]));
      },
    },
  }
);

export const config = {
  matcher: [
    // Les ressources statiques servies depuis /public doivent être exclues :
    // sans cette exclusion, `authorized()` renvoyait false pour /sw.js et le
    // navigateur recevait une redirection 307 vers /login au lieu du script.
    // L'enregistrement du service worker échouait donc à chaque chargement.
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|robots\\.txt|sitemap\\.xml|media/|api/auth/session|api/auth/csrf).*)",
  ],
};
