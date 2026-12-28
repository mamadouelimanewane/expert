import { describe, expect, it } from "vitest";
import { COMPTES_EXPOSES, motDePasseExpose } from "@/lib/securite/comptes-exposes";

describe("comptes au mot de passe exposé", () => {
  it("couvre les six adresses de l'ancien fichier", () => {
    expect(COMPTES_EXPOSES.size).toBe(6);
  });
  it("bloque tant que le mot de passe n'a pas été changé après la fuite", () => {
    expect(motDePasseExpose("Admin@Cabinet360.com", null)).toBe(true);
    expect(motDePasseExpose("traore@import-export.sn", new Date("2026-09-01"))).toBe(true);
    expect(motDePasseExpose("traore@import-export.sn", new Date("2026-12-29"))).toBe(false);
  });
  it("ne touche pas les autres comptes", () => {
    expect(motDePasseExpose("mamadouelimane.dia@gmail.com", null)).toBe(false);
    expect(motDePasseExpose(null, null)).toBe(false);
  });
});
