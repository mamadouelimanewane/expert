import { describe, expect, it } from "vitest";
import { controlerReponse, LOTS, relanceDue } from "@/lib/demandes/modeles";

const jour = 86_400_000;

describe("liste de demandes", () => {
  it("propose des modèles par mission", () => {
    expect(LOTS.map((l) => l.id)).toEqual(["audit", "cloture", "fiscal"]);
    expect(LOTS[0].demandes.length).toBeGreaterThan(10);
  });

  it("contrôle la réponse du client", () => {
    const spec = { attendu: "document" as const, formats: ["pdf"], mots: ["releve"] };
    expect(controlerReponse(spec, { texte: "voilà", fichiers: [] }).conforme).toBe(false);
    expect(controlerReponse(spec, { fichiers: [{ nom: "Relevé mars.pdf", mimeType: "application/pdf", taille: 50_000 }] }).conforme).toBe(true);
    const mauvais = controlerReponse(spec, { fichiers: [{ nom: "photo.jpg", mimeType: "image/jpeg", taille: 50_000 }] });
    expect(mauvais.alertes).toHaveLength(2);
    expect(controlerReponse({ attendu: "texte" }, { texte: "Aucun litige", fichiers: [] }).conforme).toBe(true);
  });

  it("relance au bon moment", () => {
    const now = new Date("2026-12-10T08:00:00Z");
    const base = { statut: "ENVOYEE", relances: 0, derniereRelanceAt: null };
    expect(relanceDue({ ...base, echeance: new Date(now.getTime() + 10 * jour) }, now)).toBe(false);
    expect(relanceDue({ ...base, echeance: new Date(now.getTime() + 1.5 * jour) }, now)).toBe(true);
    expect(relanceDue({ ...base, relances: 1, echeance: new Date(now.getTime() + 1.5 * jour), derniereRelanceAt: new Date(now.getTime() - 2 * jour) }, now)).toBe(false);
    expect(relanceDue({ ...base, relances: 2, echeance: new Date(now.getTime() - 5 * jour), derniereRelanceAt: new Date(now.getTime() - 3 * jour) }, now)).toBe(true);
    expect(relanceDue({ ...base, relances: 2, echeance: new Date(now.getTime() - 5 * jour), derniereRelanceAt: new Date(now.getTime() - 2 * jour) }, now)).toBe(false);
    expect(relanceDue({ ...base, statut: "TRAITEE", echeance: new Date(now.getTime() - 5 * jour) }, now)).toBe(false);
  });
});
