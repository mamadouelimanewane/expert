import { describe, expect, it } from "vitest";
import { pointsInspection } from "@/lib/cac/dossier-inspection";

describe("préparation au contrôle qualité", () => {
  it("signale les déclarations et formations manquantes", () => {
    const p = pointsInspection({ annee: 2026, collaborateurs: [{ id: "a", nom: "Awa", role: "EXPERT" }, { id: "b", nom: "Moussa", role: "COLLABORATOR" }], heuresFormation: { a: 8 }, declarationsSignees: new Set(["a"]), clientsActifs: 3, clientsSansKyc: 1, lettresSignees: 3, clientsAvecLettre: 3, mandats: 0, mandatsAvecDossier: 0, dossiersCacClos: 0, isqmEvaluation: false, isqmComposantes: 2 });
    expect(p.find((x) => x.theme === "Indépendance")?.valeur).toMatch(/Moussa/);
    expect(p.find((x) => x.theme === "Formation continue")?.statut).toBe("A_COMPLETER");
    expect(p.find((x) => x.theme === "Commissariat aux comptes")?.statut).toBe("SANS_OBJET");
    expect(p.find((x) => x.libelle === "Lettres de mission signées")?.statut).toBe("OK");
  });
});
