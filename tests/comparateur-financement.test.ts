import { describe, expect, it } from "vitest";
import {
  comparerModesFinancement,
  type InputComparateurFinancement,
} from "@/lib/ohada/comparateur-financement";

const baseInput: InputComparateurFinancement = {
  montantBesoinXOF: 100_000_000,
  dureeMois: 36,
  tauxISPourcent: 30,
  tauxCreditAnnuelPourcent: 8.5,
  fraisDossierCreditPourcent: 1,
  apportPersonnelPourcent: 20,
  tauxLeasingAnnuelPourcent: 10.5,
  valeurResiduellePourcent: 5,
  depotGarantieLeasingPourcent: 5,
  dsoMoyenJours: 60,
  commissionAffacturagePourcent: 1.2,
  tauxFinancementFactorAnnuelPourcent: 9.5,
  retenueGarantieFactorPourcent: 10,
};

describe("Comparateur multi-financements OHADA", () => {
  it("retourne les 3 options (CREDIT_BANCAIRE, LEASING, AFFACTURAGE)", () => {
    const res = comparerModesFinancement(baseInput);
    expect(res.options).toHaveLength(3);
    expect(res.options.map((o) => o.mode)).toEqual([
      "CREDIT_BANCAIRE",
      "LEASING",
      "AFFACTURAGE",
    ]);
  });

  it("calcule correctement l'économie fiscale d'IS (30% du coût brut)", () => {
    const res = comparerModesFinancement(baseInput);
    for (const opt of res.options) {
      expect(opt.economieFiscaleISXOF).toBe(Math.round(opt.coutFinancierBrutXOF * 0.3));
      expect(opt.coutNetApresISXOF).toBe(opt.coutFinancierBrutXOF - opt.economieFiscaleISXOF);
    }
  });

  it("recommande le crédit bancaire sur un besoin d'équipement à 36 mois avec apport", () => {
    const res = comparerModesFinancement(baseInput);
    expect(res.modeRecommande).toBe("CREDIT_BANCAIRE");
    expect(res.economieVsPlusCherXOF).toBeGreaterThan(0);
  });

  it("gère un besoin nul sans NaN", () => {
    const res = comparerModesFinancement({ ...baseInput, montantBesoinXOF: 0 });
    expect(res.options.every((o) => Number.isFinite(o.coutNetApresISXOF))).toBe(true);
    expect(res.economieVsPlusCherXOF).toBe(0);
  });
});
