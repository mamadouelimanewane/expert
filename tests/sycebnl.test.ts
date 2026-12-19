import { describe, expect, it } from "vitest";
import { bilan, compteDeResultat, eligibiliteSMT, intituleSycebnl, soldes, COMPTES_SYCEBNL } from "@/lib/ebnl/sycebnl";
import { controleFiscal, deductionDonateur, recuOuvreDeduction } from "@/lib/ebnl/fiscalite-sn";
import { CLIENTS, ecrituresAssociation, hasard } from "@/lib/demo/jeu-demo";

const E = (debitCompte: string, creditCompte: string, montant: number) => ({ debitCompte, creditCompte, montant });

describe("SYCEBNL : plan et états financiers", () => {
  it("connaît les comptes propres aux EBNL", () => {
    expect(intituleSycebnl("7041")).toBe("Dons");
    expect(intituleSycebnl("16510")).toBe("Fonds affectés à un projet spécifique");
    expect(intituleSycebnl("7925")).toBe("Reprises de fonds affectés à un projet spécifique");
    expect(new Set(COMPTES_SYCEBNL.map((c) => c.numero)).size).toBe(COMPTES_SYCEBNL.length);
  });
  it("produit un compte de résultat et un bilan équilibrés", () => {
    const s = soldes([E("521", "101", 10_000_000), E("521", "713", 20_000_000), E("521", "7041", 5_000_000), E("661", "521", 12_000_000), E("622", "521", 3_000_000), E("2451", "521", 6_000_000), E("681", "2845", 1_200_000), E("521", "165", 4_000_000)]);
    const cr = compteDeResultat(s); const v = (r: string) => cr.find((l) => l.ref === r)!.net;
    expect(v("RC")).toBe(5_000_000); expect(v("RF")).toBe(20_000_000); expect(v("XA")).toBe(25_000_000);
    expect(v("XB")).toBe(16_200_000); expect(v("XE")).toBe(8_800_000);
    const b = bilan(s); const a = (r: string) => b.actif.find((l) => l.ref === r)!; const p = (r: string) => b.passif.find((l) => l.ref === r)!.net;
    expect(a("AM")).toMatchObject({ brut: 6_000_000, amort: 1_200_000, net: 4_800_000 });
    expect(p("CA")).toBe(10_000_000); expect(p("CH")).toBe(8_800_000); expect(p("CW")).toBe(4_000_000);
    expect(b.ecart).toBeCloseTo(0, 6);
  });
  it("applique le seuil du système minimal de trésorerie", () => {
    expect(eligibiliteSMT(soldes([E("521", "7041", 30_000_000)])).eligible).toBe(true);
    expect(eligibiliteSMT(soldes([E("521", "713", 30_000_001)])).eligible).toBe(false);
  });
  it("équilibre le bilan de l'association de démonstration", () => {
    const asso = CLIENTS.find((c) => c.type === "ASSOCIATION")!;
    const l = ecrituresAssociation(asso, 2026, hasard());
    expect(l.some((x) => x.credit[0] === "4431" || x.debit[0] === "411")).toBe(false);
    expect(Math.abs(bilan(soldes(l.map((x) => E(x.debit[0], x.credit[0], x.montant)))).ecart)).toBeLessThan(1);
  });
});

describe("Fiscalité des associations et ONG (Sénégal)", () => {
  it("contrôle l'agrément et le programme d'une ONG", () => {
    const c = controleFiscal({ statut: "ONG_AGREEE", dateDeclaration: "2020-01-01", dateAgrement: "2021-01-01", numeroAgrement: "A1", programmeDebut: "2025-01-01", programmeFin: "2026-06-30" }, new Date("2026-12-19"));
    expect(c.some((p) => p.niveau === "ATTENTION" && p.message.includes("deux ans de déclaration"))).toBe(true);
    expect(c.some((p) => p.niveau === "BLOQUANT" && p.message.includes("échu"))).toBe(true);
  });
  it("ne rend un reçu déductible que pour une entité désignée par arrêté", () => {
    expect(recuOuvreDeduction({ statut: "ASSOCIATION_DECLAREE", arreteDons: true })).toBe(false);
    expect(recuOuvreDeduction({ statut: "RUP", arreteDons: false })).toBe(false);
    expect(recuOuvreDeduction({ statut: "RUP", arreteDons: true })).toBe(true);
    expect(deductionDonateur(3_000_000, 400_000_000)).toEqual({ plafond: 2_000_000, deductible: 2_000_000, excedent: 1_000_000 });
  });
});
