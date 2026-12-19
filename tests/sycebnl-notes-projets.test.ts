import { describe, expect, it } from "vitest";
import { notesAnnexes, NOTES_SYCEBNL } from "@/lib/ebnl/notes";
import { tableauEmploisRessources, executionBudgetaire, reconciliationTresorerie, sourceRessource } from "@/lib/ebnl/projet-etats";

const e = (date: string, debitCompte: string, creditCompte: string, montant: number, rubrique: string | null = null) => ({ date, debitCompte, creditCompte, montant, rubrique });

describe("SYCEBNL — notes annexes", () => {
  it("compte 35 notes, du 1 au 35, et chiffre les notes à partir des écritures", () => {
    expect(new Set(NOTES_SYCEBNL.map((n) => n.numero.replace(/[A-H]$/, ""))).size).toBe(35);
    const ecr = [e("2026-03-01", "521", "7011", 800), e("2027-02-01", "521", "7011", 1000), e("2027-02-10", "2441", "521", 600), e("2027-05-10", "2441", "521", 100), e("2027-06-01", "605", "401", 300), e("2026-01-01", "2441", "521", 50), e("2027-12-31", "681", "2844", 120)];
    const n = notesAnnexes(ecr, 2027, { "3": "Texte saisi" }, [{ code: "ACT", libelle: "Activités", budget: 1000, decaissement: 400, engagement: 100 }]);
    const g = (num: string) => n.find((x) => x.numero === num)! as never as Record<string, unknown>;
    expect(g("23")).toMatchObject({ total: { n: 1000, n1: 800 }, variation: 200 });
    expect(g("19")).toMatchObject({ total: { n: 300, n1: 0 } });
    expect(g("5B")).toMatchObject({ total: { ouverture: 50, augmentations: 700, diminutions: 0, cloture: 750 } });
    expect(g("5E")).toMatchObject({ total: { augmentations: 120, cloture: 120 } });
    expect(g("3")).toMatchObject({ texte: "Texte saisi", modifie: true });
    expect(g("6")).toMatchObject({ sansObjet: true });
    expect((g("35").budget as { realisation: number; disponible: number; taux: number }[])[0]).toMatchObject({ realisation: 500, disponible: 500, taux: 50 });
    expect((g("2").texte as string)).toMatch(/SYCEBNL/);
  });
});

describe("SYCEBNL — états des projets de développement", () => {
  const ecr = [
    e("2026-02-01", "5211", "162", 5000), e("2026-04-01", "622", "5211", 1000, "ACT"),
    e("2027-01-15", "5211", "162", 3000), e("2027-01-20", "5211", "163", 1000), e("2027-03-01", "5211", "771", 50),
    e("2027-04-01", "2441", "5211", 2000, "EQUIP"), e("2027-05-01", "661", "5211", 1500, "PERS"), e("2027-06-01", "4711", "5211", 400),
  ];
  it("classe les ressources et dresse le tableau emplois-ressources", () => {
    expect([sourceRessource("162"), sourceRessource("163"), sourceRessource("771"), sourceRessource("758")]).toEqual(["FA", "FC", "INTERETS", "FD"]);
    const t = tableauEmploisRessources(ecr, 2027);
    const l = (r: string) => t.lignes.find((x) => x.ref === r)!;
    expect(l("I")).toMatchObject({ ouverture: 5000, exercice: 4050, cloture: 9050 });
    expect(l("A").exercice).toBe(2000);
    expect(l("B")).toMatchObject({ ouverture: 1000, exercice: 1900 });
    expect(l("III")).toMatchObject({ ouverture: 4000, exercice: 150, cloture: 4150 });
    expect(t).toMatchObject({ fondsDebut: 4000, encaisseNette: 4150, fondsFin: 4150, ecartControle: 0, interets: 50 });
    const t2 = tableauEmploisRessources(ecr, 2027, { debut: 4000, fin: 4100 });
    expect(t2.ecartControle).toBe(50);
    const r = reconciliationTresorerie(t, 0, 200);
    expect(r.find((x) => x.ref === "G")!.montant).toBe(4150);
    expect(r[r.length - 1].montant).toBe(3950);
    expect(r.find((x) => x.ref === "D")!.montant).toBe(1000);
  });
  it("suit l'exécution budgétaire par rubrique, antérieur compris", () => {
    const b = executionBudgetaire([{ rubrique: "ACT", libelle: "Activités", montant: 3000 }, { rubrique: "EQUIP", libelle: "Équipements", montant: 1500, engage: 200 }], ecr, 2027);
    expect(b.lignes.find((x) => x.code === "ACT")).toMatchObject({ cumulAnterieur: 1000, decaissement: 0, realisation: 1000, disponible: 2000 });
    expect(b.lignes.find((x) => x.code === "EQUIP")).toMatchObject({ decaissement: 2000, engagement: 200, disponible: -700 });
    expect(b.lignes.find((x) => x.code === "PERS")).toMatchObject({ libelle: "Dépenses hors budget", decaissement: 1500 });
  });
});
