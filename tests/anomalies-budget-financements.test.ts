import { describe, it, expect } from "vitest";
import { trousNumerotation, datesInhabituelles, montantsRondsRepetes, doublonsFournisseurs } from "@/lib/compta/anomalies";
import { budgetTresorerie, baseDepuisSoldes } from "@/lib/compta/budget-tresorerie";
import { executionFinancement } from "@/lib/compta/financements";

describe("Contrôles d'anomalies", () => {
  it("trous de numérotation et doublons", () => {
    expect(trousNumerotation(["FA-001", "FA-002", "FA-004", "FA-004", "FA-005"])).toEqual([{ prefixe: "FA-", manquants: [3], premier: 1, dernier: 5, doublons: [4] }]);
  });
  it("week-end, saisie tardive, montants ronds, doublons fournisseurs", () => {
    const d = datesInhabituelles([{ id: "a", journal: "AC", numero: 1, date: new Date("2026-03-07"), piece: null, libelle: "x", createdAt: new Date("2027-02-01") }], new Date("2026-12-31"));
    expect([d.weekend.length, d.tardives.length]).toEqual([1, 1]);
    expect(montantsRondsRepetes([1, 2, 3].map(() => ({ compte: "622100", debit: 500000, credit: 0 })))).toEqual([{ compte: "622100", montant: 500000, occurrences: 3 }]);
    expect(doublonsFournisseurs([{ ecritureId: "e1", tiersId: "t", compte: "401100", credit: 118000, date: new Date("2026-03-01") }, { ecritureId: "e2", tiersId: "t", compte: "401100", credit: 118000, date: new Date("2026-03-04") }]).length).toBe(1);
  });
});

describe("Budget de trésorerie", () => {
  it("décale les encaissements et cumule le solde", () => {
    const base = baseDepuisSoldes([{ compte: "701100", debit: 0, credit: 12_000_000 }, { compte: "601100", debit: 6_000_000, credit: 0 }]);
    expect(base.caMensuel).toBe(1_000_000);
    const p = budgetTresorerie(base, { tresorerieInitiale: 0, croissancePct: 0, delaiClientsJours: 0, delaiFournisseursJours: 0, tauxTVA: 0, investissements: [{ mois: 2, montant: 300000, libelle: "PC" }], financements: [], remboursementsMensuels: 0 }, ["2026-01", "2026-02"]);
    expect(p.map((x) => x.solde)).toEqual([500000, 700000]);
  });
});

describe("Suivi par financement", () => {
  it("exécution par rubrique d'après la ventilation", () => {
    const e = executionFinancement([{ compte: "622100", debit: 1000, credit: 0, ventilation: [{ sectionId: "s", pct: 50 }] }, { compte: "605100", debit: 400, credit: 0, ventilation: [{ sectionId: "s", pct: 100 }] }], "s", [{ rubrique: "62", libelle: "Loyers", montant: 1000 }], { debut: null, fin: null });
    expect(e.rubriques[0].realise).toBe(500);
    expect(e.nonRattache).toBe(400);
    expect(e.realiseTotal).toBe(900);
  });
});
