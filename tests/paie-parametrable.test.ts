import { describe, expect, it } from "vitest";
import { calculerPaieParametree, controlerParams, impotProgressif, partsFiscales, PARAMS_VIDES, type ParamsPaie } from "@/lib/payroll/parametrable";
import { couverture } from "@/lib/plateforme/couverture";

const p: ParamsPaie = {
  ...PARAMS_VIDES("XX"), version: "test",
  cotisations: [
    { code: "RET", libelle: "Retraite", nature: "SOCIAL", assiette: "BRUT", plafondMensuel: 500_000, tauxSalarial: 4, tauxPatronal: 6, deductibleIR: true },
    { code: "TX", libelle: "Taxe", nature: "IMPOT", assiette: "BRUT", plafondMensuel: null, tauxSalarial: 1, tauxPatronal: 2, deductibleIR: false },
  ],
  bareme: { periode: "MENSUEL", tranches: [{ jusqua: 100_000, taux: 0 }, { jusqua: null, taux: 10 }], quotient: { actif: false, partBase: 1, partConjoint: 0, partEnfant: 0, partsMax: 1 } },
};

describe("paie paramétrable", () => {
  it("impôt progressif et parts", () => {
    expect(impotProgressif(300_000, [{ jusqua: 100_000, taux: 0 }, { jusqua: 200_000, taux: 10 }, { jusqua: null, taux: 20 }])).toBe(30_000);
    expect(partsFiscales({ actif: true, partBase: 1, partConjoint: 1, partEnfant: 0.5, partsMax: 3 }, "MARIE", 4)).toBe(3);
  });
  it("bulletin : plafond, déductibilité, impôts et charges patronales", () => {
    const r = calculerPaieParametree(p, { baseSalary: 600_000, absencesDays: 0, overtimeHours: 0, bonuses: 0, transportAllowance: 0, maritalStatus: "CELIBATAIRE", childrenCount: 0 });
    expect(r.socialSecurity).toBe(20_000);
    expect(r.taxableIncome).toBe(580_000);
    expect(r.taxes).toBe(48_000 + 6_000);
    expect(r.netSalary).toBe(600_000 - 20_000 - 54_000);
    expect(r.employerContributions).toBe(30_000 + 12_000);
  });
  it("contrôles avant validation et couverture", () => {
    expect(controlerParams({ ...PARAMS_VIDES("XX"), version: "v" }, [])).toHaveLength(4);
    expect(controlerParams(p, [{ libelle: "Code de sécurité sociale", url: "" }])).toEqual([]);
    const c = couverture();
    expect(c).toHaveLength(17);
    expect(c.find((x) => x.code === "SN")!.etats.PAIE).toBe("DISPONIBLE");
    expect(c.find((x) => x.code === "TG")!.etats.PAIE).toBe("PARAMETRABLE");
  });
});
