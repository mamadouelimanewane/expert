import { describe, expect, it } from "vitest";
import { lireDroits, motifRefus } from "@/lib/compta/droits";

describe("validation à deux niveaux", () => {
  const d = lireDroits({ validationDeuxNiveaux: true });
  it("le collaborateur et l'assistant saisissent mais ne valident pas", () => {
    expect(motifRefus(d, { id: "c", role: "COLLABORATOR" }, "saisie")).toBeNull();
    expect(motifRefus(d, { id: "c", role: "COLLABORATOR" }, "validation")).toMatch(/deux niveaux/);
    expect(motifRefus(d, { id: "a", role: "ASSISTANT" }, "validation")).toMatch(/deux niveaux/);
  });
  it("l'expert et l'administrateur valident", () => {
    expect(motifRefus(d, { id: "e", role: "EXPERT" }, "validation")).toBeNull();
    expect(motifRefus(d, { id: "x", role: "ADMIN" }, "validation")).toBeNull();
  });
  it("désactivée par défaut", () => {
    expect(lireDroits({}).validationDeuxNiveaux).toBe(false);
    expect(motifRefus(lireDroits({}), { id: "c", role: "COLLABORATOR" }, "validation")).toBeNull();
  });
  it("se combine avec la séparation des tâches", () => {
    const s = lireDroits({ validationDeuxNiveaux: true, separationTaches: true });
    expect(motifRefus(s, { id: "e", role: "EXPERT" }, "validation", "e")).toMatch(/Séparation/);
  });
});
