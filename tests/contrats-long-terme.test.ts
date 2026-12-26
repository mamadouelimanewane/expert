import { describe, expect, it } from "vitest";
import { ajustementProvisionPerte, ecritureRegularisation, situationContrat } from "@/lib/compta/contrats-long-terme";

const contrat = { libelle: "Immeuble R+4", prixTotal: 100_000_000, methode: "COUTS" as const, compteProduit: "705000" };

describe("contrats à long terme", () => {
  it("reconnaît le CA à l'avancement par les coûts et calcule les factures à établir", () => {
    const s = situationContrat(contrat, { coutsTotauxEstimes: 80_000_000, coutsEngagesCumul: 32_000_000, factureCumul: 30_000_000 });
    expect(s.avancement).toBe(40);
    expect(s.caCumul).toBe(40_000_000);
    expect(s.ecartFacturation).toBe(10_000_000);
    expect(s.margeCumul).toBe(8_000_000);
    expect(s.perteTerminaison).toBe(0);
    const l = ecritureRegularisation(contrat, s.ecartFacturation);
    expect(l.map((x) => [x.compte, x.debit, x.credit])).toEqual([["418100", 10_000_000, 0], ["705000", 0, 10_000_000]]);
  });
  it("calcule le CA de l'exercice à partir du cumul antérieur, et les produits d'avance", () => {
    const n1 = situationContrat(contrat, { coutsTotauxEstimes: 80_000_000, coutsEngagesCumul: 32_000_000, factureCumul: 30_000_000 });
    const n = situationContrat(contrat, { coutsTotauxEstimes: 80_000_000, coutsEngagesCumul: 60_000_000, factureCumul: 85_000_000 }, { caReconnuCumul: n1.caCumul });
    expect(n.caCumul).toBe(75_000_000);
    expect(n.caExercice).toBe(35_000_000);
    expect(n.ecartFacturation).toBe(-10_000_000);
    expect(ecritureRegularisation(contrat, n.ecartFacturation).map((x) => x.compte)).toEqual(["705000", "477000"]);
  });
  it("provisionne la perte à terminaison non encore constatée", () => {
    const s = situationContrat(contrat, { coutsTotauxEstimes: 110_000_000, coutsEngagesCumul: 44_000_000, factureCumul: 40_000_000 });
    expect(s.margePrevue).toBe(-10_000_000);
    expect(s.margeCumul).toBe(-4_000_000);
    expect(s.perteTerminaison).toBe(6_000_000);
    expect(ajustementProvisionPerte("x", 6_000_000, 0).sens).toBe("DOTATION");
    const rep = ajustementProvisionPerte("x", 2_000_000, 6_000_000);
    expect(rep.sens).toBe("REPRISE");
    expect(rep.lignes.map((l) => [l.compte, l.debit, l.credit])).toEqual([["198000", 4_000_000, 0], ["791000", 0, 4_000_000]]);
  });
  it("avancement physique plafonné à 100 %", () => {
    expect(situationContrat({ ...contrat, methode: "TRAVAUX" }, { coutsTotauxEstimes: 0, coutsEngagesCumul: 0, avancementManuel: 120, factureCumul: 0 }).avancement).toBe(100);
  });
});
