import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const routes = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? routes(p) : n === "route.ts" ? [p] : []; });

describe("API comptables : identifiants validés avant la base", () => {
  it("chaque route qui lit clientId ou un identifiant de chemin le valide", () => {
    const fichiers = routes("src/app/api/compta");
    expect(fichiers.length).toBeGreaterThan(30);
    for (const f of fichiers) {
      const s = readFileSync(f, "utf8");
      if (s.includes('searchParams.get("clientId")')) expect(s, f).toMatch(/OBJECT_ID\.test\(clientId\)/);
      if (s.includes("params: Promise<{ id: string }>")) expect(s, f).toMatch(/OBJECT_ID\.test\(id\)/);
      expect(s, f).not.toMatch(/clientId: z\.string\(\)(?!\.regex)/);
    }
  });
});
