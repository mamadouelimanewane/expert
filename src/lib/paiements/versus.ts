import { champ } from "@/lib/paiements/versus-protocole";

// ─────────────────────────────────────────────────────────────────────────────
// Client HTTP de l'API Versus Fintech (business).
//
// Configuration par variables d'environnement — jamais d'identifiant dans le
// code ni dans le dépôt :
//   VERSUS_BASE_URL       https://business-staging.versusfintech.com (test)
//                         puis l'adresse de production fournie par Versus
//   VERSUS_LOGIN          identifiant partenaire
//   VERSUS_PASSWORD       mot de passe partenaire
//   VERSUS_WEBHOOK_TOKEN  secret aléatoire placé dans l'URL de notification
// ─────────────────────────────────────────────────────────────────────────────

export class ErreurVersus extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

export function versusConfigure(): boolean {
  return Boolean(process.env.VERSUS_BASE_URL && process.env.VERSUS_LOGIN && process.env.VERSUS_PASSWORD);
}

const baseUrl = () => {
  const b = (process.env.VERSUS_BASE_URL || "").replace(/\/+$/, "");
  if (!/^https:\/\//.test(b)) throw new ErreurVersus("VERSUS_BASE_URL doit être une adresse https.");
  return b;
};

let jeton: { valeur: string; expire: number } | null = null;

async function lireJson(r: Response): Promise<unknown> {
  const texte = await r.text();
  try {
    return texte ? JSON.parse(texte) : null;
  } catch {
    return { message: texte.slice(0, 300) };
  }
}

async function connexion(): Promise<string> {
  if (!versusConfigure()) throw new ErreurVersus("Versus n'est pas configuré : renseignez VERSUS_BASE_URL, VERSUS_LOGIN et VERSUS_PASSWORD.");
  const r = await fetch(`${baseUrl()}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ login: process.env.VERSUS_LOGIN, password: process.env.VERSUS_PASSWORD }),
    cache: "no-store",
  });
  const corps = await lireJson(r);
  const token = champ(corps, "access_token", "token");
  if (!r.ok || typeof token !== "string") throw new ErreurVersus(`Connexion à Versus refusée (HTTP ${r.status}).`, r.status);
  // Durée de vie non documentée : jeton réutilisé 30 minutes, renouvelé sur un 401.
  jeton = { valeur: token, expire: Date.now() + 30 * 60_000 };
  return token;
}

async function jetonValide(forcer = false): Promise<string> {
  if (!forcer && jeton && jeton.expire > Date.now()) return jeton.valeur;
  return connexion();
}

/** Appel authentifié ; un 401 déclenche une reconnexion et un seul nouvel essai. */
async function appel(chemin: string, init: { method: "GET" | "POST"; corps?: unknown }): Promise<unknown> {
  for (let essai = 0; essai < 2; essai++) {
    const token = await jetonValide(essai === 1);
    const r = await fetch(`${baseUrl()}${chemin}`, {
      method: init.method,
      headers: { Accept: "application/json", Authorization: `Bearer ${token}`, ...(init.corps ? { "Content-Type": "application/json" } : {}) },
      body: init.corps ? JSON.stringify(init.corps) : undefined,
      cache: "no-store",
    });
    if (r.status === 401 && essai === 0) continue;
    const corps = await lireJson(r);
    if (!r.ok) {
      const message = champ(corps, "message", "error");
      throw new ErreurVersus(`Versus a refusé la demande (HTTP ${r.status})${typeof message === "string" ? ` : ${message}` : ""}.`, r.status);
    }
    return corps;
  }
  throw new ErreurVersus("Versus : authentification impossible.");
}

/** Moyens de paiement proposés par Versus (GET /api/services). */
export async function listerServices(): Promise<{ id: number; nom: string }[]> {
  const corps = await appel("/api/services", { method: "GET" });
  const liste = Array.isArray(corps) ? corps : (champ(corps, "services", "data") as unknown);
  if (!Array.isArray(liste)) return [];
  return liste
    .map((s) => ({ id: Number((s as Record<string, unknown>).id), nom: String((s as Record<string, unknown>).name ?? (s as Record<string, unknown>).label ?? (s as Record<string, unknown>).code ?? "Service") }))
    .filter((s) => Number.isInteger(s.id));
}

/** Demande de paiement (POST /api/payment). Renvoie le lien et les instructions. */
export async function demanderPaiement(corps: Record<string, unknown>) {
  const r = await appel("/api/payment", { method: "POST", corps });
  return {
    reference: champ(r, "reference", "payment_reference") as string | undefined,
    lien: champ(r, "link", "payment_link", "url") as string | undefined,
    liensParMoyen: champ(r, "payment_links") as Record<string, string> | undefined,
    instructions: champ(r, "instructions", "message") as string | undefined,
    brut: r,
  };
}

/** Statut d'un paiement (GET /api/payment/{reference}), source de vérité avant de solder une facture. */
export async function consulterPaiement(reference: string): Promise<unknown> {
  if (!/^[A-Za-z0-9._:-]{1,100}$/.test(reference)) throw new ErreurVersus("Référence Versus invalide.");
  const r = await fetch(`${baseUrl()}/api/payment/${encodeURIComponent(reference)}`, { headers: { Accept: "application/json" }, cache: "no-store" });
  const corps = await lireJson(r);
  if (!r.ok) throw new ErreurVersus(`Statut Versus indisponible (HTTP ${r.status}).`, r.status);
  return corps;
}
