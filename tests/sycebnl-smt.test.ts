import { describe, expect, it } from "vitest";
import { journalUnique, amortissement, compteResultatSmt, bilanSmt, INVENTAIRE_VIDE, colonneDepense } from "@/lib/ebnl/smt";

const e = (date: string, debitCompte: string, creditCompte: string, montant: number, libelle = "") => ({ date, debitCompte, creditCompte, montant, libelle });

describe("SYCEBNL — système minimal de trésorerie", () => {
  const ecr = [
    e("2026-12-31", "571", "701", 100), e("2026-12-31", "521", "701", 400),
    e("2027-01-10", "571", "701", 300, "Cotisations janvier"), e("2027-02-01", "521", "711", 1000, "Subvention mairie"),
    e("2027-03-01", "6011", "571", 200, "Achat riz distribution"), e("2027-03-15", "622", "521", 150, "Loyer"),
    e("2027-04-01", "2441", "521", 600, "Ordinateur"), e("2027-05-01", "521", "571", 50, "Versement banque"),
    e("2027-06-01", "521", "7068", 80, "Kermesse"),
  ];
  it("tient le journal unique, par colonne, avec report et solde", () => {
    const j = journalUnique(ecr, 2027);
    expect(j).toMatchObject({ report: 500, recettes: 1380, depenses: 950, soldeAReporter: 930, caisse: 150, banque: 780 });
    expect(j.totaux).toMatchObject({ Cotisations: 300, Subventions: 1000, "Autres recettes": 80, "Achats de biens liés à l'activité": 200, "Matériel, mobilier et autres": 600, "Services extérieurs": 150 });
    expect(j.lignes).toHaveLength(6);
    expect(colonneDepense("661")).toBe("Salaires");
    const avecAN = journalUnique([...ecr, e("2027-01-01", "571", "121", 70, "À nouveaux caisse")], 2027);
    expect(avecAN).toMatchObject({ report: 70, caisse: 120 });
  });
  it("amortit au prorata et produit compte de résultat et bilan équilibrés", () => {
    expect(amortissement({ designation: "PC", montant: 600, dateAcquisition: "2027-04-01", dureeAns: 3 }, 2027)).toEqual({ dotation: 150, cumul: 150, vnc: 450, sorti: false });
    expect(amortissement({ designation: "PC", montant: 600, dateAcquisition: "2027-04-01", dureeAns: 3 }, 2028).dotation).toBe(200);
    const j = journalUnique(ecr, 2027);
    const inv = { ...INVENTAIRE_VIDE, immobilisations: [{ designation: "Ordinateur", montant: 600, dateAcquisition: "2027-04-01", dureeAns: 3 }], stocks: [{ designation: "Riz", quantite: 5, prixUnitaire: 10 }], creances: [{ nom: "Membre X", montant: 30 }], dettes: [{ nom: "Fournisseur", montant: 20 }], dotations: [{ nom: "Fondateurs", nature: "NON_CONSOMPTIBLE" as const, montant: 100 }] };
    const cr = compteResultatSmt(j, inv, INVENTAIRE_VIDE, 2027);
    const m = (r: string) => cr.lignes.find((l) => l.ref === r)!.montant;
    expect([m("KA"), m("KB"), m("JA"), m("JB"), m("JF"), m("KZ")]).toEqual([1300, 80, 200, 150, 0, 1030]);
    expect([m("VA"), m("VB"), m("VC"), m("JG"), m("KZC")]).toEqual([50, 30, -20, -150, 940]);
    const b = bilanSmt(j, inv, cr.resultat, 2027);
    const a = (r: string) => b.actif.find((l) => l.ref === r)!.montant, p = (r: string) => b.passif.find((l) => l.ref === r)!.montant;
    expect([a("GA"), a("GB"), a("GC"), a("GD"), a("GE"), a("GZ")]).toEqual([450, 50, 30, 150, 780, 1460]);
    expect([p("HA"), p("HB"), p("HD"), p("HC"), p("HZ")]).toEqual([100, 940, 20, 400, 1460]);
  });
});
