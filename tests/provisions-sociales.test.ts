import { describe, it, expect } from "vitest";
import { indemniteFinCarriere, provisionCongesPayes, repriseSubvention, empreinteEcritures } from "@/lib/compta/provisions-sociales";

describe("Provisions sociales et subventions", () => {
  it("barème des indemnités de fin de carrière par tranches", () => {
    expect(indemniteFinCarriere(100000, 3)).toBe(75000);
    expect(indemniteFinCarriere(100000, 12)).toBe(5 * 25000 + 5 * 30000 + 2 * 40000);
  });
  it("congés payés : salaire / 26 × jours restants, majoré des charges", () => {
    const r = provisionCongesPayes([{ nom: "A", salaireMensuel: 260000, anciennete: 2, joursAcquis: 30, joursPris: 20 }], 10);
    expect(r.total).toBe(110000);
  });
  it("reprise de subvention au rythme de l'amortissement linéaire", () => {
    const bien = { value: 10000000, residualValue: 0, usefulLifeYears: 5, depreciationMethod: "LINEAIRE", serviceDate: new Date("2025-01-01"), purchaseDate: new Date("2025-01-01") };
    expect(repriseSubvention(5000000, bien, 2026)).toBe(1000000);
  });
  it("empreinte indépendante de l'ordre, sensible au contenu", () => {
    const e1 = { journal: "AC", numero: 1, date: new Date("2026-01-02"), piece: "F1", libelle: "x", lignes: [{ compte: "601", debit: 100, credit: 0, libelle: null }, { compte: "401", debit: 0, credit: 100, libelle: null }] };
    const e2 = { ...e1, numero: 2, piece: "F2" };
    expect(empreinteEcritures([e1, e2]).empreinte).toBe(empreinteEcritures([e2, e1]).empreinte);
    expect(empreinteEcritures([e1]).empreinte).not.toBe(empreinteEcritures([{ ...e1, libelle: "y" }]).empreinte);
  });
});
