import { describe, it, expect } from "vitest";
import { ventilationParTaux, lignesAutoliquidation, rapprochementDeclare, calculDepuisNotes } from "@/lib/compta/tva-detail";
import { derogatoiresExercice, lignesDerogatoires } from "@/lib/compta/derogatoires";
import { moisDePeriode, rapprocherPaie } from "@/lib/compta/rapprochement-paie";

describe("TVA approfondie", () => {
  it("ventile par taux et repère l'exonéré", () => {
    const v = ventilationParTaux([
      { ecritureId: "a", compte: "701100", debit: 0, credit: 1000 }, { ecritureId: "a", compte: "443100", debit: 0, credit: 180 },
      { ecritureId: "b", compte: "706100", debit: 0, credit: 500 },
    ]);
    expect(v.taux).toEqual([{ taux: 18, base: 1000, tva: 180, ecritures: 1 }, { taux: 0, base: 500, tva: 0, ecritures: 1 }]);
  });
  it("autoliquide les prestations de non-résidents sans TVA", () => {
    const a = lignesAutoliquidation([{ ecritureId: "x", compte: "632400", debit: 1000, credit: 0 }, { ecritureId: "x", compte: "401100", debit: 0, credit: 1000, tiersId: "nr" }], new Set(["nr"]), 18, { tvaAutoliquidee: "443500", tvaDeductible: "445200" }, "2026-03");
    expect(a.tva).toBe(180);
    expect(a.lignes.map((l) => l.compte)).toEqual(["445200", "443500"]);
  });
  it("rapproche le projet de déclaration", () => {
    expect(calculDepuisNotes('Projet … : {"caHT":1000,"collectee":180}')).toEqual({ caHT: 1000, collectee: 180 });
    expect(rapprochementDeclare({ caHT: 1000, collectee: 180 }, { caHT: 1200, collectee: 216 }).statut).toBe("ECART");
  });
});

describe("Amortissements dérogatoires", () => {
  it("dotation quand le fiscal dépasse le comptable", () => {
    const b = { code: "I1", label: "Camion", value: 10000000, residualValue: 0, usefulLifeYears: 5, depreciationMethod: "LINEAIRE", fiscalMethod: null, fiscalLifeYears: 4, serviceDate: new Date("2026-01-01"), purchaseDate: new Date("2026-01-01") };
    const d = derogatoiresExercice([b], 2026);
    expect(d[0].ecart).toBe(500000);
    expect(lignesDerogatoires(d, { amortDerogatoires: "151000", dotationsReglementees: "851000", reprisesReglementees: "861000" }, 2026).map((l) => [l.compte, l.debit, l.credit])).toEqual([["851000", 500000, 0], ["151000", 0, 500000]]);
  });
});

describe("Rapprochement paie", () => {
  it("reconnaît le mois et compare aux comptes", () => {
    expect(moisDePeriode("Juin 2026")).toBe("2026-06");
    expect(moisDePeriode("Février 2026")).toBe("2026-02");
    const r = rapprocherPaie({ brut: 1000, net: 800, impots: 100, salariales: 100, patronales: 200 }, [{ compte: "661100", debit: 1000, credit: 0 }, { compte: "664100", debit: 200, credit: 0 }, { compte: "422100", debit: 0, credit: 800 }, { compte: "431100", debit: 0, credit: 300 }, { compte: "447200", debit: 0, credit: 100 }], { salaires: "661100", chargesSociales: "664100", personnel: "422100", organismesSociaux: "431100", impotsSalaires: "447200" });
    expect(r.concordant).toBe(true);
  });
});
