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

import { estSensible } from "@/lib/compta/droits";
describe("validation à deux niveaux limitée aux écritures sensibles", () => {
  const d = lireDroits({ validationDeuxNiveaux: true, seuilSensible: 1_000_000, comptesSensibles: ["57"] });
  it("sans critère, toutes les écritures sont concernées", () => {
    expect(estSensible(lireDroits({}), [{ compte: "601", debit: 10 }])).toBe(true);
  });
  it("repère le montant ou le compte sensible", () => {
    expect(estSensible(d, [{ compte: "601", debit: 50_000 }, { compte: "401", credit: 50_000 }])).toBe(false);
    expect(estSensible(d, [{ compte: "601", debit: 2_000_000 }])).toBe(true);
    expect(estSensible(d, [{ compte: "571", debit: 1000 }])).toBe(true);
  });
  it("un collaborateur valide seul une écriture non sensible", () => {
    expect(motifRefus(d, { id: "c", role: "COLLABORATOR" }, "validation", null, false)).toBeNull();
    expect(motifRefus(d, { id: "c", role: "COLLABORATOR" }, "validation", null, true)).toMatch(/sensible/);
  });
});
