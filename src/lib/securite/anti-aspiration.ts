// ─────────────────────────────────────────────────────────────────────────────
// Protection contre l'aspiration de l'application.
//
// En phase de test, n'importe qui peut ouvrir une session de démonstration :
// la menace réaliste est un robot qui parcourt tous les écrans pour recopier
// l'application. Trois défenses, toutes côté serveur :
//   1. les robots déclarés (aspirateurs, navigateurs sans écran, robots
//      d'entraînement d'IA) n'ont pas accès aux écrans de l'application ;
//   2. le nombre d'écrans ouverts par minute et par heure est plafonné, plus
//      bas pour une session de démonstration qu'un compte réel ;
//   3. un lien piège, invisible pour un humain et interdit aux robots
//      honnêtes, signale tout aspirateur qui le suit.
// Ces règles ne remplacent pas la confidentialité du code source.
// ─────────────────────────────────────────────────────────────────────────────

/** Aspirateurs et navigateurs pilotés par programme. */
const ASPIRATEURS = [
  /headlesschrome/i, /phantomjs/i, /puppeteer/i, /playwright/i, /selenium/i, /webdriver/i, /electron\/.*\bheadless/i,
  /httrack/i, /webcopier/i, /offline explorer/i, /teleport ?pro/i, /webzip/i, /sitesucker/i, /webreaper/i, /wget\//i, /curl\//i,
  /python-requests/i, /python-urllib/i, /scrapy/i, /httpx/i, /aiohttp/i, /go-http-client/i, /java\/\d/i, /libwww-perl/i,
  /mechanize/i, /axios\/\d/i, /node-fetch/i, /undici/i, /okhttp/i, /colly/i, /crawler4j/i, /apache-httpclient/i,
];

/** Robots de collecte pour l'entraînement ou la recherche des IA. */
export const ROBOTS_IA = ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "CCBot", "anthropic-ai", "ClaudeBot", "Claude-Web", "Google-Extended", "Bytespider", "PerplexityBot", "Amazonbot", "Applebot-Extended", "Meta-ExternalAgent", "FacebookBot", "cohere-ai", "Diffbot", "ImagesiftBot", "Omgilibot", "YouBot", "Timpibot"];
const ROBOTS_IA_RE = new RegExp(ROBOTS_IA.map((r) => r.replace(/[-]/g, "\\-")).join("|"), "i");

/** Robots d'analyse commerciale (référencement concurrentiel). */
const ROBOTS_ANALYSE = [/semrushbot/i, /ahrefsbot/i, /dotbot/i, /mj12bot/i, /petalbot/i, /blexbot/i, /dataforseobot/i, /serpstatbot/i, /seekportbot/i];

export function typeDeRobot(ua: string | null | undefined): "AUCUN_UA" | "ASPIRATEUR" | "IA" | "ANALYSE" | null {
  if (!ua || !ua.trim()) return "AUCUN_UA";
  if (ROBOTS_IA_RE.test(ua)) return "IA";
  if (ASPIRATEURS.some((r) => r.test(ua))) return "ASPIRATEUR";
  if (ROBOTS_ANALYSE.some((r) => r.test(ua))) return "ANALYSE";
  return null;
}

/** Appels machine légitimes, authentifiés autrement que par la session (clé d'API, signature, jeton). */
const ROUTES_MACHINE = ["/api/statut", "/api/v1", "/api/mcp", "/api/webhooks", "/api/payments/webhook", "/api/payments/versus/webhook", "/api/health", "/api/externe", "/api/portal"];
export function estRouteMachine(pathname: string) {
  return ROUTES_MACHINE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Pages publiques vitrine, où les moteurs de recherche classiques restent bienvenus. */
const VITRINE = new Set(["/", "/tarifs", "/abonnement", "/decouvrir", "/outils", "/securite", "/partenaires", "/developpeurs", "/conditions", "/mentions-legales", "/confidentialite"]);
export const estPageVitrine = (pathname: string) => VITRINE.has(pathname);

/**
 * Faut-il refuser cette requête à un robot ?
 * - routes machine : jamais (elles ont leur propre authentification) ;
 * - pages vitrine : seuls les robots d'IA, aspirateurs et analyseurs sont refusés ;
 * - écrans de l'application : tout robot identifié, et toute requête sans navigateur.
 */
export function refuserRobot(pathname: string, ua: string | null | undefined): string | null {
  if (estRouteMachine(pathname)) return null;
  const t = typeDeRobot(ua);
  if (!t) return null;
  if (estPageVitrine(pathname)) return t === "AUCUN_UA" ? null : `robot_${t.toLowerCase()}`;
  return `robot_${t.toLowerCase()}`;
}

/** Une navigation vers un écran (pas un appel de données ni une ressource). */
export function estNavigationEcran(pathname: string, entetes: { get(n: string): string | null }) {
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return false;
  if (/\.[a-z0-9]{2,5}$/i.test(pathname)) return false;
  // Navigation interne de Next.js (changement d'écran sans rechargement) ; les préchargements ne comptent pas.
  if (entetes.get("rsc") === "1") return !entetes.get("next-router-prefetch") && entetes.get("purpose") !== "prefetch";
  const dest = entetes.get("sec-fetch-dest");
  if (dest) return dest === "document";
  return (entetes.get("accept") ?? "").includes("text/html");
}

/** Plafonds d'écrans ouverts : un humain qui travaille n'en approche jamais. */
export function plafondsEcrans(demonstration: boolean) {
  return demonstration
    ? { minute: { limite: 40, fenetre: 60 }, heure: { limite: 400, fenetre: 3600 } }
    : { minute: { limite: 120, fenetre: 60 }, heure: { limite: 2000, fenetre: 3600 } };
}

/** Chemin du lien piège (interdit dans robots.txt, jamais affiché à un humain). */
export const CHEMIN_PIEGE = "/api/securite/plan-complet";

export const PAGE_TROP_DE_PAGES = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Pause demandée</title><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;color:#0f1e17"><h1 style="font-size:1.4rem">Trop d'écrans ouverts en peu de temps</h1><p>Pour protéger le service, l'ouverture d'écrans est momentanément ralentie. Patientez une minute, puis rechargez la page.</p><p style="color:#64748b;font-size:.9rem">Cabinet 360</p></body></html>`;
