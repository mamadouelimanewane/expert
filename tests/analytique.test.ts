import { describe, expect, it } from "vitest";
import { calculer, planModele, regleDuCompte, verifierPlan, type Plan } from "@/lib/analytique/moteur";

const plan: Plan = {
  sections: [
    { code: "ADM", nom: "Administration", type: "AUXILIAIRE" }, { code: "ENT", nom: "Entretien", type: "AUXILIAIRE" },
    { code: "PRO", nom: "Production", type: "PRINCIPALE", nbUnites: 1000 }, { code: "DIS", nom: "Distribution", type: "PRINCIPALE" },
  ],
  cles: [{ code: "SURF", nom: "Surface", repartition: { ADM: 20, ENT: 20, PRO: 40, DIS: 20 } }],
  regles: [{ prefixe: "60", section: "PRO" }, { prefixe: "62", cle: "SURF" }, { prefixe: "66", section: "ADM" }, { prefixe: "67", nonIncorporable: true }, { prefixe: "70", section: "DIS" }],
  cessions: [{ auxiliaire: "ADM", repartition: { ENT: 20, PRO: 40, DIS: 40 } }, { auxiliaire: "ENT", repartition: { ADM: 10, PRO: 90 } }],
};

describe("comptabilité analytique", () => {
  it("contrôle le plan", () => {
    expect(verifierPlan(plan)).toEqual([]);
    const faux = { ...plan, cles: [{ code: "SURF", nom: "Surface", repartition: { PRO: 60 } }] };
    expect(verifierPlan(faux)[0]).toMatch(/60 %/);
    expect(verifierPlan({ ...plan, cessions: [] }).length).toBe(2);
    for (const a of ["INDUSTRIE", "COMMERCE", "SERVICES"] as const) expect(verifierPlan(planModele(a))).toEqual([]);
  });

  it("préfixe le plus précis", () => {
    expect(regleDuCompte("605100", [{ prefixe: "60", section: "A" }, { prefixe: "605", section: "B" }])?.section).toBe("B");
  });

  it("ventile, répartit les auxiliaires avec prestations réciproques et concorde avec la générale", () => {
    const r = calculer([
      { numero: "601000", debit: 500_000, credit: 0 }, { numero: "622000", debit: 100_000, credit: 0 },
      { numero: "661000", debit: 200_000, credit: 0 }, { numero: "671000", debit: 30_000, credit: 0 },
      { numero: "641000", debit: 10_000, credit: 0 }, { numero: "701000", debit: 0, credit: 1_000_000 }, { numero: "411000", debit: 99, credit: 0 },
    ], plan);
    expect(r.converge).toBe(true);
    expect(r.nonAffectes.map((n) => n.numero)).toEqual(["641000"]);
    expect(r.nonIncorporees.map((n) => n.numero)).toEqual(["671000"]);
    // ADM = 200 000 + 20 000 + 10 % ENT ; ENT = 20 000 + 20 % ADM → ADM ≈ 224 489,8 ; ENT ≈ 64 898
    const total = r.principales.reduce((s, p) => s + p.total, 0);
    expect(Math.round(total)).toBe(800_000);
    expect(r.concordance.ecart).toBe(0);
    expect(r.concordance.resultatGeneral).toBe(160_000);
    const pro = r.principales.find((p) => p.code === "PRO")!;
    expect(Math.round(pro.coutUnite!)).toBe(Math.round(pro.total / 1000));
    // Résultat analytique = résultat général + charges écartées de l'analytique (non incorporées, non affectées).
    expect(r.concordance.resultatAnalytique).toBe(r.concordance.resultatGeneral + r.concordance.nonIncorporees + r.concordance.nonAffectees);
    expect(r.concordance.resultatAnalytique).toBe(200_000);
  });
});
