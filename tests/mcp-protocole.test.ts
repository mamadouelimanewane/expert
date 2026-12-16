import { describe, expect, it } from "vitest";
import { traiterMessage, verifierArguments, VERSION_PROTOCOLE, type OutilMcp } from "@/lib/mcp/protocole";

const serveur = { nom: "cabinet-360", version: "1.0.0" };
const outils: OutilMcp[] = [
  {
    nom: "echo",
    titre: "Écho",
    description: "Renvoie le texte",
    schema: { type: "object", properties: { texte: { type: "string" }, n: { type: "integer" } }, required: ["texte"], additionalProperties: false },
    executer: async (a) => ({ texte: a.texte }),
  },
  {
    nom: "panne",
    titre: "Panne",
    description: "Échoue",
    schema: { type: "object", properties: {} },
    executer: async () => {
      throw new Error("Dossier introuvable dans ce cabinet.");
    },
  },
];

const appel = (method: string, params?: unknown, id: number | undefined = 1) =>
  traiterMessage({ jsonrpc: "2.0", ...(id !== undefined ? { id } : {}), method, ...(params ? { params } : {}) }, outils, serveur);

describe("serveur MCP — protocole", () => {
  it("répond à initialize avec ses capacités", async () => {
    const r = await appel("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(r && "result" in r && r.result).toMatchObject({ protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "cabinet-360" } });
    const inconnue = await appel("initialize", { protocolVersion: "1999-01-01" });
    expect(inconnue && "result" in inconnue && (inconnue.result as { protocolVersion: string }).protocolVersion).toBe(VERSION_PROTOCOLE);
  });

  it("ne répond pas aux notifications", async () => {
    // (un paramètre par défaut remplacerait `undefined` : on construit le message à la main)
    expect(await traiterMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, outils, serveur)).toBeNull();
  });

  it("liste les outils en lecture seule", async () => {
    const r = await appel("tools/list");
    const tools = (r as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } }).result.tools;
    expect(tools.map((t) => t.name)).toEqual(["echo", "panne"]);
    expect(tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  });

  it("exécute un outil et rend le résultat en texte et en structure", async () => {
    const r = await appel("tools/call", { name: "echo", arguments: { texte: "bonjour" } });
    expect((r as { result: { structuredContent: unknown; isError?: boolean } }).result).toMatchObject({ structuredContent: { texte: "bonjour" } });
  });

  it("rend les erreurs d'arguments et d'exécution à l'assistant", async () => {
    const manquant = await appel("tools/call", { name: "echo", arguments: {} });
    expect((manquant as { result: { isError: boolean } }).result.isError).toBe(true);
    const panne = await appel("tools/call", { name: "panne", arguments: {} });
    expect((panne as { result: { isError: boolean; content: { text: string }[] } }).result).toMatchObject({ isError: true, content: [{ text: "Dossier introuvable dans ce cabinet." }] });
  });

  it("refuse un outil ou une méthode inconnus", async () => {
    expect(await appel("tools/call", { name: "supprimer_tout" })).toMatchObject({ error: { code: -32602 } });
    expect(await appel("resources/list")).toMatchObject({ error: { code: -32601 } });
    expect(await traiterMessage({ id: 1, method: "ping" }, outils, serveur)).toMatchObject({ error: { code: -32600 } });
  });

  it("contrôle les types et les champs inconnus", () => {
    const schema = outils[0].schema;
    expect(verifierArguments(schema, { texte: "a", n: 2 })).toBeNull();
    expect(verifierArguments(schema, { texte: "a", n: 2.5 })).toMatch(/entier/);
    expect(verifierArguments(schema, { texte: 3 })).toMatch(/chaîne/);
    expect(verifierArguments(schema, { texte: "a", autre: 1 })).toMatch(/inconnu/);
  });
});
