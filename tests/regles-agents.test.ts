import { describe, expect, it } from "vitest";
import { connaissancesPertinentes, peutConfigurerAgents, peutLancerAgents, prochainLancement } from "@/lib/agents/regles-agents";

describe("règles des agents", () => {
  it("distingue lancer et configurer", () => {
    expect(peutConfigurerAgents("EXPERT")).toBe(true);
    expect(peutConfigurerAgents("COLLABORATOR")).toBe(false);
    expect(peutLancerAgents("COLLABORATOR", "TOUS")).toBe(true);
    expect(peutLancerAgents("COLLABORATOR", "EXPERTS")).toBe(false);
    expect(peutLancerAgents("CLIENT", "TOUS")).toBe(false);
  });
  it("choisit les connaissances utiles", () => {
    const f = [
      { id: "1", titre: "Vocabulaire", categorie: "VOCABULAIRE", contenu: "On dit « dossier », pas « client »." },
      { id: "2", titre: "Procédure de relance TVA", categorie: "PROCEDURE", contenu: "Relancer le client le 10 du mois pour la TVA." },
      { id: "3", titre: "Barème paie", categorie: "BAREME", contenu: "Bulletin : 5 000 FCFA." },
    ];
    expect(connaissancesPertinentes(f, "contrôle de la TVA du mois").map((x) => x.id)).toEqual(["1", "2"]);
  });
  it("planifie les missions", () => {
    expect(prochainLancement("HEBDOMADAIRE", new Date("2026-12-26T10:00:00Z")).toISOString()).toBe("2026-12-28T07:00:00.000Z");
    expect(prochainLancement("HEBDOMADAIRE", new Date("2026-12-28T10:00:00Z")).toISOString()).toBe("2027-01-04T07:00:00.000Z");
    expect(prochainLancement("MENSUELLE", new Date("2026-12-26T10:00:00Z")).toISOString()).toBe("2027-01-02T07:00:00.000Z");
  });
});
