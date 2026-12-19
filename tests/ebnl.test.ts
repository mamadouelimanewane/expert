import { describe, expect, it } from "vitest";
import { budgetContreRealise, fondsAffectes, registreCsv, vigilanceDons, versDevise, estDepense } from "@/lib/ebnl/regles";

const e = (montant: number, debitCompte: string, rubrique: string | null) => ({ montant, debitCompte, creditCompte: "521", rubrique, date: "2027-01-10" });
const don = (o: Partial<{ montant: number; devise: string; nature: string; origine: string; affecte: boolean; qualite: string; donateur: string }>) => ({ montant: 100, devise: "XOF", nature: "VIREMENT", origine: "LOCALE", affecte: false, projetId: null, date: "2027-01-01", donateur: "X", qualite: "PERSONNE_PHYSIQUE", ...o });

describe("Entités à but non lucratif (SYCEBNL)", () => {
  it("compare le budget au réalisé par rubrique et signale les dépassements", () => {
    const r = budgetContreRealise([{ rubrique: "PERS", libelle: "Personnel", montant: 1000 }, { rubrique: "ACT", libelle: "Activités", montant: 500 }], [e(600, "661", "PERS"), e(700, "605", "ACT"), e(50, "624", "AUTRE"), e(999, "411", "PERS")]);
    expect(r.suivi.find((s) => s.rubrique === "PERS")).toMatchObject({ realise: 600, reste: 400, depassement: false });
    expect(r.suivi.find((s) => s.rubrique === "ACT")).toMatchObject({ realise: 700, depassement: true });
    expect(r.horsBudget).toEqual([{ rubrique: "AUTRE", montant: 50 }]);
    expect(r.total).toMatchObject({ budget: 1500, realise: 1350 });
    expect(estDepense({ debitCompte: "2451" }) && !estDepense({ debitCompte: "411" })).toBe(true);
  });
  it("calcule les fonds affectés à reporter, devises converties au taux de la convention", () => {
    expect(fondsAffectes([don({ montant: 1000, devise: "EUR", affecte: true }), don({ montant: 5000, affecte: false })], 400_000, 655.957)).toEqual({ recus: 655957, employes: 400000, aReporter: 255957 });
    expect(versDevise(655957, 655.957)).toBeCloseTo(1000, 6);
  });
  it("signale les dons à vigilance renforcée", () => {
    const a = vigilanceDons([don({ nature: "ESPECES", montant: 2_000_000 }), don({ qualite: "ANONYME", montant: 600_000 }), don({ origine: "ETRANGERE" })]);
    expect(a.map((x) => x.niveau)).toEqual(["ELEVE", "MOYEN", "MOYEN"]);
    expect(vigilanceDons([don({ nature: "ESPECES", montant: 50_000 })])).toEqual([]);
  });
  it("exporte le registre des donateurs en CSV lisible par Excel", () => {
    const csv = registreCsv([{ ...don({ donateur: 'Fondation "A"', montant: 12.5 }), numero: 1, objet: "Puits" }]);
    expect(csv.startsWith("\uFEFFN°;Date;Donateur")).toBe(true);
    expect(csv).toContain('1;2027-01-01;"Fondation ""A""";PERSONNE_PHYSIQUE;LOCALE;VIREMENT;12,5;XOF;Non;"Puits"');
  });
});
