import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { PAGES_EXEMPLE, natureExemple } from "@/lib/pages-exemple";
import { ECRANS_REMPLACES } from "@/lib/navigation/ecrans-remplaces";

// Tout écran qui démarre sur un jeu d'exemple codé en dur doit être signalé par le bandeau.
describe("Écrans à données d'exemple", () => {
  it("chaque écran listé existe", () => {
    for (const p of Object.keys(PAGES_EXEMPLE)) expect(existsSync(`src/app${p}/page.tsx`), p).toBe(true);
  });
  it("aucun écran ne démarre sur des données d'exemple sans être listé", () => {
    const fichiers = execSync(`grep -rlE "useState<[^>]*>\\((DONNEES_INITIALES|[A-Z_]*(EXEMPLE|DEMO|MOCK|FICTI)[A-Z_]*)\\b" src/app --include=page.tsx || true`).toString().trim().split("\n").filter(Boolean);
    const manquants = fichiers.map((f) => f.replace(/^src\/app/, "").replace(/\/page\.tsx$/, "")).filter((p) => !natureExemple(p) && !ECRANS_REMPLACES[p]);
    expect(manquants).toEqual([]);
  });
  it("le bandeau est monté dans la coque de l'application", () => {
    expect(readFileSync("src/components/layout/AppShell.tsx", "utf8")).toContain("<BandeauExemple />");
  });
});
