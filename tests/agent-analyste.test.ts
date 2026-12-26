import { describe, expect, it } from "vitest";
import { analyserDossier, nombresDuTexte, propositionsParametrage, scenariosTresorerie, verifierNote, type LigneAnalyse } from "@/lib/agents/analyste";

const d = (s: string) => new Date(`${s}T00:00:00Z`);
const vente = (date: string, m: number): LigneAnalyse[] => [{ compte: "521100", debit: m, credit: 0, date: d(date) }, { compte: "701100", debit: 0, credit: m, date: d(date), libelle: "Vente marchandises" }];
const charge = (date: string, compte: string, m: number, libelle = "Achat"): LigneAnalyse[] => [{ compte, debit: m, credit: 0, date: d(date), libelle }, { compte: "521100", debit: 0, credit: m, date: d(date) }];
const contexte = { brouillons: 2, declarationsEnRetard: 1, declarationsSous15Jours: 0, demandesEnRetard: 0, honorairesImpayes: 0 };

describe("agent analyste", () => {
  const lignes = [
    ...vente("2025-11-10", 9_000_000), ...vente("2026-08-05", 10_000_000), ...vente("2026-09-05", 10_000_000), ...vente("2026-10-05", 10_000_000), ...vente("2026-11-05", 5_000_000),
    ...charge("2026-11-20", "605200", 8_000_000, "Facture SENELEC électricité"),
    { compte: "471000", debit: 300_000, credit: 0, date: d("2026-11-21") }, { compte: "521100", debit: 0, credit: 300_000, date: d("2026-11-21") },
  ];
  const a = analyserDossier(lignes, contexte, d("2026-12-26"));

  it("calcule les faits du mois de référence et les constats", () => {
    expect(a.reference).toBe("2026-11");
    expect(a.faits.find((f) => f.libelle === "Chiffre d'affaires de 2026-11")?.valeur).toBe(5_000_000);
    const titres = a.constats.map((c) => c.titre);
    expect(titres).toContain("Chiffre d'affaires en baisse");
    expect(titres).toContain("Mois déficitaire");
    expect(titres).toContain("Comptes d'attente non soldés");
    expect(titres).toContain("Déclarations en retard");
    expect(a.constats[0].niveau).toBe("alerte");
    expect(a.constats.every((c) => c.faits.every((id) => a.faits.some((f) => f.id === id)))).toBe(true);
  });

  it("vérifie les chiffres d'une note et repère un chiffre inventé", () => {
    const ok = verifierNote("En 2026-11, le chiffre d'affaires atteint 5 000 000 FCFA [F1], en baisse de 50 % [F6] ; 3 points à suivre.", a.faits);
    expect(ok.fiable).toBe(true);
    const ko = verifierNote("Le chiffre d'affaires atteint 7 450 000 FCFA [F99].", a.faits);
    expect(ko.fiable).toBe(false);
    expect(ko.nonRetrouves).toEqual(["7 450 000"]);
    expect(ko.referencesInconnues).toEqual(["F99"]);
    expect(nombresDuTexte("5,0 millions de FCFA")[0].valeur).toBe(5_000_000);
    expect(verifierNote("soit 5 millions de FCFA", a.faits).fiable).toBe(true);
  });

  it("propose trois scénarios de trésorerie", () => {
    const s = scenariosTresorerie(a.serie, 6, 3_000_000, 60);
    expect(s.map((x) => x.id)).toEqual(["prudent", "central", "volontaire"]);
    expect(s[0].soldeFinal).toBeLessThan(s[1].soldeFinal);
    expect(s[2].soldeFinal).toBeGreaterThan(s[1].soldeFinal);
    expect(s[1].soldes).toHaveLength(6);
  });

  it("propose les comptes absents du plan et des règles d'imputation constantes", () => {
    const histo = [1, 2, 3, 4].flatMap((i) => charge(`2026-0${i}-10`, "605200", 100_000, `Facture SENELEC ${i}`));
    const p = propositionsParametrage([...lignes, ...histo], new Set(["521100", "701100"]), new Set());
    expect(p.comptes.map((c) => c.numero)).toContain("605200");
    expect(p.regles.find((r) => r.cle === "senelec")?.compte).toBe("605200");
    expect(propositionsParametrage(histo, new Set(), new Set(["senelec|sortie"])).regles.find((r) => r.cle === "senelec")).toBeUndefined();
  });

  it("gère un dossier vide", () => {
    expect(analyserDossier([], contexte).reference).toBeNull();
  });
});
