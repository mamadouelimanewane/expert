import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

// ─────────────────────────────────────────────────────────────────────────────
// Signature électronique avec code de vérification (règles pures).
//
// Le signataire reçoit un lien personnel ; avant de signer, il demande un code
// à six chiffres envoyé à son adresse e-mail. Le code n'est jamais stocké en
// clair (empreinte salée par le jeton), expire au bout de 10 minutes et
// n'accepte que 5 essais. La signature enregistre un dossier de preuve :
// empreinte du document, identité déclarée, canal vérifié, date, adresse IP,
// navigateur, et une empreinte de l'ensemble qui rend toute retouche visible.
//
// C'est une signature électronique simple avec vérification de l'adresse
// e-mail : elle n'est pas une signature qualifiée (pas de certificat délivré
// par un prestataire de confiance). L'écran le dit au signataire.
// ─────────────────────────────────────────────────────────────────────────────

export const DUREE_CODE_MS = 10 * 60 * 1000;
export const ESSAIS_MAX = 5;
export const CODES_MAX = 5;
export const VALIDITE_JOURS = 30;

export const OBJETS = {
  LETTRE_MISSION: "Lettre de mission",
  LIASSE: "États financiers / liasse",
  PROPOSITION: "Proposition commerciale",
  PV: "Procès-verbal",
  MANDAT: "Mandat",
  AUTRE: "Autre document",
} as const;
export type ObjetSignature = keyof typeof OBJETS;

export const MENTION_LEGALE =
  "Signature électronique simple avec vérification de l'adresse e-mail par code à usage unique. Elle n'est pas une signature électronique qualifiée.";

export function nouveauJeton(): string {
  return randomBytes(32).toString("hex");
}

export function nouveauCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hacherCode(code: string, jeton: string): string {
  return createHash("sha256").update(`${jeton}:${code}`).digest("hex");
}

export function codeCorrect(saisi: string, attendu: string | null | undefined, jeton: string): boolean {
  if (!attendu || !/^\d{6}$/.test(saisi.trim())) return false;
  const a = Buffer.from(hacherCode(saisi.trim(), jeton), "hex");
  const b = Buffer.from(attendu, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function empreinte(contenu: Buffer | string): string {
  return createHash("sha256").update(contenu).digest("hex");
}

/** Masque une adresse pour l'afficher au signataire : ma***@exemple.sn */
export function masquerEmail(email: string): string {
  const [u, d] = email.split("@");
  if (!d) return "***";
  return `${u.slice(0, 2)}${"*".repeat(Math.max(1, Math.min(6, u.length - 2)))}@${d}`;
}

/** Normalise le nom pour comparer ce qui est saisi au nom attendu (accents, casse, espaces). */
export function normaliserNom(nom: string): string {
  return nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
}

export function nomConcorde(saisi: string, attendu: string): boolean {
  const a = normaliserNom(saisi).split(" ").filter(Boolean);
  const b = new Set(normaliserNom(attendu).split(" ").filter(Boolean));
  if (!a.length || !b.size) return false;
  // Tous les mots attendus doivent figurer dans ce qui est saisi (ordre libre).
  return [...b].every((m) => a.includes(m));
}

export type EtatDemande = "ENVOYEE" | "SIGNEE" | "REFUSEE" | "ANNULEE" | "EXPIREE";

export function etatEffectif(d: { statut: string; expireAt: Date | string }, maintenant = new Date()): EtatDemande {
  if (d.statut === "ENVOYEE" && new Date(d.expireAt).getTime() < maintenant.getTime()) return "EXPIREE";
  return d.statut as EtatDemande;
}

export type Preuve = {
  version: 1;
  document: { titre: string; empreinte: string };
  signataire: { nomAttendu: string; nomSaisi: string; email: string; canalVerifie: "EMAIL_CODE" };
  horodatage: string;
  ip: string;
  navigateur: string;
  consentement: string;
  mention: string;
  sceau: string;
};

export function construirePreuve(p: {
  titre: string; empreinteDocument: string; nomAttendu: string; nomSaisi: string; email: string;
  horodatage: Date; ip: string; navigateur: string; consentement: string;
}): Preuve {
  const base = {
    version: 1 as const,
    document: { titre: p.titre, empreinte: p.empreinteDocument },
    signataire: { nomAttendu: p.nomAttendu, nomSaisi: p.nomSaisi, email: p.email, canalVerifie: "EMAIL_CODE" as const },
    horodatage: p.horodatage.toISOString(),
    ip: p.ip.slice(0, 100),
    navigateur: p.navigateur.slice(0, 300),
    consentement: p.consentement,
    mention: MENTION_LEGALE,
  };
  return { ...base, sceau: empreinte(JSON.stringify(base)) };
}

/** Vérifie qu'un dossier de preuve n'a pas été retouché depuis la signature. */
export function preuveIntacte(p: Preuve): boolean {
  const { sceau, ...base } = p;
  return empreinte(JSON.stringify(base)) === sceau;
}

export const CONSENTEMENT =
  "J'ai lu le document et j'accepte de le signer électroniquement. Je reconnais que cette signature m'engage comme une signature manuscrite.";
