import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";

// ─────────────────────────────────────────────────────────────────────────────
// Visioconférence Jitsi Meet (open source, Apache 2.0).
//
// Trois façons de la faire tourner, choisies par variables d'environnement :
//
// 1. PUBLIC (par défaut, aucune configuration) : serveur public meet.jit.si.
//    Gratuit, mais la première personne doit se connecter (Google, GitHub ou
//    Facebook) pour ouvrir la salle, et l'intégration dans une page est coupée
//    au bout de 5 minutes : la réunion s'ouvre donc dans un nouvel onglet.
// 2. JAAS (8x8, éditeur de Jitsi) : JAAS_APP_ID, JAAS_KID, JAAS_PRIVATE_KEY.
//    Hébergé, gratuit jusqu'à 25 utilisateurs actifs par mois ; la réunion
//    s'affiche dans Cabinet 360 et le collaborateur en est le modérateur.
// 3. AUTO-HÉBERGÉ : JITSI_DOMAIN (ex. visio.moncabinet.sn), et si le serveur
//    exige des jetons, JITSI_APP_ID + JITSI_APP_SECRET.
// ─────────────────────────────────────────────────────────────────────────────

export type ModeVisio = "PUBLIC" | "JAAS" | "AUTO_HEBERGE";

export type ConfigVisio = { mode: ModeVisio; domaine: string; integrable: boolean };

export type Participant = { id: string; nom: string; email?: string | null; moderateur: boolean };

export type AccesSalle = {
  mode: ModeVisio;
  domaine: string;
  /** Nom de salle tel que l'attend l'API iframe (préfixé de l'AppID pour JaaS). */
  salle: string;
  url: string;
  jeton: string | null;
  integrable: boolean;
};

export function configVisio(env: Record<string, string | undefined> = process.env): ConfigVisio {
  if (env.JAAS_APP_ID && env.JAAS_KID && env.JAAS_PRIVATE_KEY) return { mode: "JAAS", domaine: "8x8.vc", integrable: true };
  const domaine = (env.JITSI_DOMAIN ?? "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (domaine && domaine !== "meet.jit.si") return { mode: "AUTO_HEBERGE", domaine, integrable: true };
  return { mode: "PUBLIC", domaine: "meet.jit.si", integrable: false };
}

/** Nom de salle imprévisible : connaître le nom suffit pour entrer sur un serveur sans jetons. */
export function nouvelleSalle(): string {
  return `Cabinet360-${randomBytes(12).toString("hex")}`;
}

export function salleValide(salle: unknown): salle is string {
  return typeof salle === "string" && /^Cabinet360-[a-f0-9]{24}$/.test(salle);
}

/**
 * Clé privée JaaS reconstruite au format PEM, quelle que soit la façon dont
 * elle a été collée dans Vercel : sur plusieurs lignes, sur une seule ligne
 * (retours à la ligne remplacés par des espaces), avec des « \n » littéraux,
 * entre guillemets, ou sans les lignes BEGIN / END.
 */
export function normaliserClePrivee(brut: string): string {
  const texte = brut.trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n").replace(/\r/g, "");
  const m = texte.match(/-----BEGIN ([A-Z ]+)-----([\s\S]*?)-----END \1-----/);
  const type = m ? m[1].trim() : "PRIVATE KEY";
  const corps = (m ? m[2] : texte).replace(/[^A-Za-z0-9+/=]/g, "");
  const lignes = corps.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${type}-----\n${lignes.join("\n")}\n-----END ${type}-----\n`;
}

function clePrivee(brut: string): string {
  return normaliserClePrivee(brut);
}

export function accesSalle(salle: string, p: Participant, env: Record<string, string | undefined> = process.env, maintenant = new Date()): AccesSalle {
  const config = configVisio(env);
  const nbf = Math.floor(maintenant.getTime() / 1000) - 10;
  const exp = nbf + 4 * 3600;

  if (config.mode === "JAAS") {
    const appId = env.JAAS_APP_ID!;
    const jeton = jwt.sign(
      {
        aud: "jitsi", iss: "chat", sub: appId, room: salle, nbf, exp,
        context: {
          user: { id: p.id, name: p.nom, email: p.email ?? "", moderator: p.moderateur ? "true" : "false" },
          features: { livestreaming: "false", recording: "false", transcription: "false", "outbound-call": "false" },
        },
      },
      clePrivee(env.JAAS_PRIVATE_KEY!),
      { algorithm: "RS256", header: { alg: "RS256", kid: env.JAAS_KID!, typ: "JWT" } },
    );
    return { mode: "JAAS", domaine: "8x8.vc", salle: `${appId}/${salle}`, url: `https://8x8.vc/${appId}/${salle}?jwt=${jeton}`, jeton, integrable: true };
  }

  if (config.mode === "AUTO_HEBERGE") {
    const avecJeton = !!(env.JITSI_APP_ID && env.JITSI_APP_SECRET);
    const jeton = avecJeton
      ? jwt.sign(
          { aud: env.JITSI_APP_ID, iss: env.JITSI_APP_ID, sub: config.domaine, room: salle, nbf, exp, moderator: p.moderateur, context: { user: { id: p.id, name: p.nom, email: p.email ?? "" } } },
          env.JITSI_APP_SECRET!, { algorithm: "HS256" },
        )
      : null;
    return { mode: "AUTO_HEBERGE", domaine: config.domaine, salle, url: `https://${config.domaine}/${salle}${jeton ? `?jwt=${jeton}` : ""}`, jeton, integrable: true };
  }

  return { mode: "PUBLIC", domaine: "meet.jit.si", salle, url: `https://meet.jit.si/${salle}#userInfo.displayName=${encodeURIComponent(JSON.stringify(p.nom))}`, jeton: null, integrable: false };
}

/** Accès à une salle, ou message clair si la clé de visio configurée est inutilisable. */
export function accesSalleSur(salle: string, p: Participant): { ok: true; acces: AccesSalle } | { ok: false; erreur: string } {
  try {
    return { ok: true, acces: accesSalle(salle, p) };
  } catch (e) {
    console.error("Visio : signature du jeton impossible —", e instanceof Error ? e.message : "erreur inconnue");
    return { ok: false, erreur: "La clé de visioconférence configurée est illisible : vérifiez JAAS_PRIVATE_KEY dans Vercel (contenu complet du fichier de clé privée)." };
  }
}
