import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Les routes de plateforme (tous les cabinets) n'acceptent que les opérateurs, jamais le seul rôle ADMIN d'un cabinet.
describe("Routes de plateforme réservées aux opérateurs", () => {
  for (const f of ["src/app/api/backoffice/route.ts", "src/app/api/backoffice/securite/route.ts", "src/app/api/backoffice/sauvegardes/route.ts", "src/app/api/backoffice/commercial/route.ts", "src/app/api/admin/abonnements/route.ts", "src/app/api/admin/seed-demo/route.ts", "src/app/api/admin/reset-passwords/route.ts", "src/app/api/admin/erreurs/route.ts"]) {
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
  it("aucune session de repli n'est fabriquée, même en phase de test", () => {
    const s = readFileSync("src/lib/auth.ts", "utf8");
    expect(s).not.toMatch(/TESTEUR/);
    expect(s).toMatch(/if \(!session\?\.user\) return null;/);
    expect(s).toMatch(/\?\? \(PHASE_TEST \? CABINET_DEMO : null\)/);
  });
  it("le droit d'opérateur exige une session réelle", async () => {
    const { estOperateurSession } = await import("@/lib/ia/compteur");
    process.env.PLATEFORME_ADMINS = "ops@exemple.sn";
    expect(estOperateurSession({ email: "ops@exemple.sn", authReelle: false })).toBe(false);
    expect(estOperateurSession({ email: "ops@exemple.sn" })).toBe(false);
    expect(estOperateurSession({ email: "ops@exemple.sn", authReelle: true })).toBe(true);
    expect(estOperateurSession({ email: "autre@exemple.sn", authReelle: true })).toBe(false);
    const op = readFileSync("src/lib/securite/operateur.ts", "utf8");
    expect(op).toMatch(/niveauOperateurSession\(session\)/);
    const { niveauOperateurSession } = await import("@/lib/ia/compteur");
    process.env.PLATEFORME_SUPPORT = "aide@exemple.sn";
    expect(niveauOperateurSession({ email: "aide@exemple.sn", authReelle: true })).toBe("support");
    expect(niveauOperateurSession({ email: "aide@exemple.sn", authReelle: false })).toBeNull();
    expect(niveauOperateurSession({ email: "ops@exemple.sn", authReelle: true })).toBe("admin");
    expect(estOperateurSession({ email: "aide@exemple.sn", authReelle: true })).toBe(false);
  });
  it("le lien de réinitialisation n'est jamais renvoyé à l'opérateur", () => {
    const s = readFileSync("src/app/api/admin/reset-passwords/route.ts", "utf8");
    expect(s).not.toMatch(/lienDefinition/);
  });
});
