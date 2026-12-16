// ─────────────────────────────────────────────────────────────────────────────
// Serveur MCP (Model Context Protocol) de Cabinet 360 — partie protocole.
//
// Le MCP permet à un assistant d'IA (Claude, ChatGPT, Copilot…) d'interroger
// les dossiers du cabinet avec ses propres outils. Ce module ne fait que
// l'aiguillage JSON-RPC 2.0 (initialize, tools/list, tools/call, ping) : il est
// pur, testé sans base, et ne connaît pas les outils, qu'on lui passe.
// Transport : HTTP « streamable » en mode réponse JSON simple (sans flux SSE),
// ce que les clients MCP acceptent.
// ─────────────────────────────────────────────────────────────────────────────

export const VERSION_PROTOCOLE = "2025-06-18";
const VERSIONS_ACCEPTEES = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);

export type SchemaJson = { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties?: boolean };

export type OutilMcp = {
  nom: string;
  titre: string;
  description: string;
  schema: SchemaJson;
  executer: (args: Record<string, unknown>) => Promise<unknown>;
};

type Id = string | number | null;
type Requete = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
export type Reponse =
  | { jsonrpc: "2.0"; id: Id; result: unknown }
  | { jsonrpc: "2.0"; id: Id; error: { code: number; message: string; data?: unknown } };

export const ERREURS = {
  PARSE: -32700,
  REQUETE_INVALIDE: -32600,
  METHODE_INCONNUE: -32601,
  PARAMETRES_INVALIDES: -32602,
  INTERNE: -32603,
} as const;

const erreur = (id: Id, code: number, message: string, data?: unknown): Reponse => ({ jsonrpc: "2.0", id, error: { code, message, ...(data !== undefined ? { data } : {}) } });
const succes = (id: Id, result: unknown): Reponse => ({ jsonrpc: "2.0", id, result });

/** Contrôle minimal des arguments d'un outil contre son schéma (types simples et champs requis). */
export function verifierArguments(schema: SchemaJson, args: unknown): string | null {
  if (args === undefined || args === null) args = {};
  if (typeof args !== "object" || Array.isArray(args)) return "Les arguments doivent être un objet.";
  const a = args as Record<string, unknown>;
  for (const champ of schema.required ?? []) {
    if (a[champ] === undefined || a[champ] === null || a[champ] === "") return `Argument requis manquant : ${champ}.`;
  }
  for (const [champ, valeur] of Object.entries(a)) {
    const def = schema.properties[champ] as { type?: string; enum?: unknown[] } | undefined;
    if (!def) {
      if (schema.additionalProperties === false) return `Argument inconnu : ${champ}.`;
      continue;
    }
    if (def.type === "string" && typeof valeur !== "string") return `${champ} doit être une chaîne.`;
    if ((def.type === "integer" || def.type === "number") && (typeof valeur !== "number" || !Number.isFinite(valeur))) return `${champ} doit être un nombre.`;
    if (def.type === "integer" && !Number.isInteger(valeur)) return `${champ} doit être un entier.`;
    if (def.enum && !def.enum.includes(valeur)) return `${champ} doit valoir : ${def.enum.join(", ")}.`;
  }
  return null;
}

/**
 * Traite un message JSON-RPC. Renvoie la réponse, ou null pour une
 * notification (aucune réponse attendue).
 */
export async function traiterMessage(message: unknown, outils: OutilMcp[], serveur: { nom: string; version: string; instructions?: string }): Promise<Reponse | null> {
  if (!message || typeof message !== "object" || Array.isArray(message)) return erreur(null, ERREURS.REQUETE_INVALIDE, "Requête JSON-RPC invalide.");
  const m = message as Requete;
  const estNotification = m.id === undefined;
  const id: Id = typeof m.id === "string" || typeof m.id === "number" ? m.id : null;
  if (m.jsonrpc !== "2.0" || typeof m.method !== "string") return estNotification ? null : erreur(id, ERREURS.REQUETE_INVALIDE, "Requête JSON-RPC invalide.");
  if (estNotification) return null; // notifications/initialized, notifications/cancelled…

  const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;

  switch (m.method) {
    case "initialize": {
      const demandee = typeof params.protocolVersion === "string" ? params.protocolVersion : VERSION_PROTOCOLE;
      return succes(id, {
        protocolVersion: VERSIONS_ACCEPTEES.has(demandee) ? demandee : VERSION_PROTOCOLE,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: serveur.nom, version: serveur.version },
        ...(serveur.instructions ? { instructions: serveur.instructions } : {}),
      });
    }
    case "ping":
      return succes(id, {});
    case "tools/list":
      return succes(id, {
        tools: outils.map((o) => ({ name: o.nom, title: o.titre, description: o.description, inputSchema: o.schema, annotations: { readOnlyHint: true, openWorldHint: false } })),
      });
    case "tools/call": {
      const nom = params.name;
      const outil = outils.find((o) => o.nom === nom);
      if (!outil) return erreur(id, ERREURS.PARAMETRES_INVALIDES, `Outil inconnu : ${String(nom)}.`);
      const args = (params.arguments ?? {}) as Record<string, unknown>;
      const invalide = verifierArguments(outil.schema, args);
      if (invalide) return succes(id, { content: [{ type: "text", text: invalide }], isError: true });
      try {
        const resultat = await outil.executer(args);
        return succes(id, {
          content: [{ type: "text", text: JSON.stringify(resultat, null, 2) }],
          structuredContent: resultat && typeof resultat === "object" && !Array.isArray(resultat) ? resultat : { resultat },
        });
      } catch (e) {
        // Erreur métier (dossier introuvable…) : rendue à l'assistant, qui peut corriger sa demande.
        const texte = e instanceof Error ? e.message : "Erreur lors de l'exécution de l'outil.";
        return succes(id, { content: [{ type: "text", text: texte }], isError: true });
      }
    }
    default:
      return erreur(id, ERREURS.METHODE_INCONNUE, `Méthode non prise en charge : ${m.method}.`);
  }
}
