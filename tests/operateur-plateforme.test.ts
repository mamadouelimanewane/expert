import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Les routes de plateforme (tous les cabinets) n'acceptent que les opérateurs, jamais le seul rôle ADMIN d'un cabinet.
describe("Routes de plateforme réservées aux opérateurs", () => {
  for (const f of ["src/app/api/admin/cabinets/route.ts", "src/app/api/admin/cabinets/[id]/route.ts", "src/app/api/admin/seed-demo/route.ts", "src/app/api/admin/reset-passwords/route.ts", "src/app/api/admin/erreurs/route.ts"]) {
    it(f, () => {
      const s = readFileSync(f, "utf8");
      expect(/requireOperateur|estOperateur/.test(s)).toBe(true);
      expect(s).not.toMatch(/role\)?\s*!==\s*"ADMIN"/);
    });
  }
  it("aucun mot de passe n'est généré ni renvoyé par la réinitialisation", () => {
    const s = readFileSync("src/app/api/admin/reset-passwords/route.ts", "utf8");
    expect(s).not.toMatch(/newPassword|bcrypt/);
  });
  it("hors phase de test, aucune session de repli n'est fabriquée", () => {
    const s = readFileSync("src/lib/auth.ts", "utf8");
    expect(s).toMatch(/return PHASE_TEST \? \{ \.\.\.TESTEUR \} : null;/);
    expect(s).toMatch(/\?\? \(PHASE_TEST \? CABINET_DEMO : null\)/);
  });
});
