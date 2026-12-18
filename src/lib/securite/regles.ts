import { createHash } from "node:crypto";

// Règles pures de la politique d'authentification (mesures ISO 27001 5.17, 8.5).

export const SEUIL_ECHECS = 5;              // échecs tolérés avant verrouillage
export const VERROU_INITIAL_MIN = 15;       // premier verrouillage
export const VERROU_MAX_MIN = 24 * 60;      // plafond
export const DUREE_SESSION_HEURES = 12;     // une journée de travail
export const LONGUEUR_MIN_MOT_DE_PASSE = 12;

/** Durée du verrouillage après `echecs` échecs consécutifs (0 = pas de verrou). */
export function dureeVerrouMinutes(echecs: number): number {
  if (echecs < SEUIL_ECHECS) return 0;
  return Math.min(VERROU_MAX_MIN, VERROU_INITIAL_MIN * 2 ** (echecs - SEUIL_ECHECS));
}

/** Clé de comptage : on ne stocke jamais l'adresse en clair. */
export function cleTentative(email: string): string {
  return createHash("sha256").update(`connexion:${email.trim().toLowerCase()}`).digest("hex");
}

const COURANTS = ["password", "motdepasse", "azerty", "qwerty", "123456", "cabinet360", "senegal", "dakar", "admin"];

/** Renvoie la liste des manquements ; vide si le mot de passe convient. */
export function controlerMotDePasse(mdp: string, contexte: { email?: string; nom?: string } = {}): string[] {
  const m: string[] = [];
  if (mdp.length < LONGUEUR_MIN_MOT_DE_PASSE) m.push(`au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères`);
  const familles = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(mdp)).length;
  if (familles < 3) m.push("au moins trois types de caractères parmi minuscules, majuscules, chiffres et symboles");
  const bas = mdp.toLowerCase();
  if (COURANTS.some((c) => bas.includes(c))) m.push("pas de mot courant (password, azerty, 123456, le nom du produit…)");
  const local = contexte.email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && bas.includes(local)) m.push("pas votre adresse e-mail");
  if (/(.)\1{3,}/.test(mdp)) m.push("pas plus de trois caractères identiques à la suite");
  return m;
}

/** Masque une adresse pour le journal : a***@domaine.sn */
export function masquerAdresse(email: string): string {
  const [l, d] = email.toLowerCase().split("@");
  return d ? `${l.slice(0, 1)}***@${d}` : "***";
}

export const ROLES_2FA_OBLIGATOIRE = ["ADMIN"];

const CHEMINS_LIBRES_2FA = ["/settings/double-authentification", "/api/securite/double-authentification", "/api/auth", "/login", "/_next", "/manifest.json", "/sw.js"];

/**
 * Après la phase de test, un administrateur sans double authentification est
 * conduit vers l'écran d'activation tant qu'il ne l'a pas faite.
 * DOUBLE_AUTH_ADMIN=facultative désactive cette obligation.
 */
export function redirectionDoubleAuth(token: { a2faManquante?: unknown } | null | undefined, chemin: string, reglage = process.env.DOUBLE_AUTH_ADMIN): "page" | "api" | null {
  if (!token?.a2faManquante || reglage === "facultative") return null;
  if (CHEMINS_LIBRES_2FA.some((c) => chemin === c || chemin.startsWith(c + "/") || chemin.startsWith(c))) return null;
  return chemin.startsWith("/api/") ? "api" : "page";
}
