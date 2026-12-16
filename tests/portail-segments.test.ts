import { describe, expect, it } from "vitest";
import { configEffective, modulesParDefaut, segmentParDefaut, validerConfig } from "@/lib/portail/segments";

describe("portail par segment", () => {
  it("déduit le segment du profil", () => {
    expect(segmentParDefaut({ fiscalRegime: "CME" })).toBe("TPE");
    expect(segmentParDefaut({ fiscalRegime: "REEL_NORMAL", nbSalaries: 12 })).toBe("PME");
    expect(segmentParDefaut({ fiscalRegime: "REEL_NORMAL", nbSalaries: 250 })).toBe("GRANDE_ENTREPRISE");
    expect(segmentParDefaut({ fiscalRegime: "REEL_SIMPLIFIE", nbEntitesConsolidees: 3 })).toBe("GRANDE_ENTREPRISE");
  });

  it("modules par défaut différents selon le segment", () => {
    expect(modulesParDefaut("TPE")).toContain("saisie");
    expect(modulesParDefaut("TPE")).not.toContain("missions");
    expect(modulesParDefaut("PME")).toContain("indicateurs");
    expect(modulesParDefaut("GRANDE_ENTREPRISE")).not.toContain("saisie");
    expect(modulesParDefaut("GRANDE_ENTREPRISE")).not.toContain("score");
  });

  it("applique le choix du cabinet et ignore les modules inconnus", () => {
    const c = configEffective({ segment: "PME", modules: ["saisie", "piratage", "documents"] }, { fiscalRegime: "CME" });
    expect(c).toEqual({ segment: "PME", modules: ["saisie", "documents"], segmentDeduit: false, modulesParDefaut: false });
    const d = configEffective(null, { fiscalRegime: "CME" });
    expect([d.segment, d.segmentDeduit, d.modulesParDefaut]).toEqual(["TPE", true, true]);
  });

  it("valide la configuration envoyée", () => {
    expect(validerConfig({ segment: "PME", modules: null })).toEqual({ ok: true, valeur: { segment: "PME", modules: null } });
    expect(validerConfig({ segment: "ETI" }).ok).toBe(false);
    expect(validerConfig({ segment: "TPE", modules: ["admin"] }).ok).toBe(false);
  });
});
