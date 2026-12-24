import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Le fichier des index doit refléter le schéma : sinon les nouveaux index ne seraient jamais créés en production.
describe("Index MongoDB", () => {
  it("index-schema.json est à jour (npm run index:extraire)", () => {
    const avant = readFileSync("src/lib/base/index-schema.json", "utf8");
    execSync("node scripts/extraire-index.mjs");
    expect(readFileSync("src/lib/base/index-schema.json", "utf8")).toBe(avant);
  });
  it("les écritures sont indexées par cabinet, client, statut et date", () => {
    const d = JSON.parse(readFileSync("src/lib/base/index-schema.json", "utf8")) as { collection: string; champs: string[] }[];
    const tpe = d.filter((x) => x.collection === "tpe_journals").map((x) => x.champs.join(","));
    expect(tpe).toContain("cabinetId,clientId,status");
    expect(tpe).toContain("cabinetId,clientId,date");
  });
});
