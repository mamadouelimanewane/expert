import { describe, expect, it } from "vitest";
import { comparerBalances, cycleDuCompte, indicateurs, lignesBalance, seuilRevue } from "@/lib/revision/revue-analytique";

const N = [
  { numero: "701100", intitule: "Ventes de marchandises", debit: 0, credit: 100_000_000 },
  { numero: "601100", intitule: "Achats de marchandises", debit: 60_000_000, credit: 0 },
  { numero: "661100", intitule: "Salaires", debit: 15_000_000, credit: 0 },
  { numero: "411100", intitule: "Clients", debit: 30_000_000, credit: 0 },
  { numero: "401100", intitule: "Fournisseurs", debit: 0, credit: 10_000_000 },
  { numero: "521100", intitule: "Banque", debit: 5_000_000, credit: 0 },
  { numero: "622200", intitule: "Locations", debit: 4_000_000, credit: 0 },
];
const N1 = [
  { numero: "701100", intitule: "Ventes de marchandises", debit: 0, credit: 90_000_000 },
  { numero: "601100", intitule: "Achats de marchandises", debit: 55_000_000, credit: 0 },
  { numero: "661100", intitule: "Salaires", debit: 14_500_000, credit: 0 },
  { numero: "411100", intitule: "Clients", debit: 12_000_000, credit: 0 },
  { numero: "401100", intitule: "Fournisseurs", debit: 0, credit: 9_000_000 },
  { numero: "521100", intitule: "Banque", debit: 0, credit: 2_000_000 },
];

describe("revue analytique", () => {
  it("rattache chaque compte au cycle du préfixe le plus long", () => {
    expect(cycleDuCompte("603100")?.id).toBe("stocks");
    expect(cycleDuCompte("601100")?.id).toBe("fournisseurs");
    expect(cycleDuCompte("681200")?.id).toBe("immobilisations");
    expect(cycleDuCompte("991000")).toBeNull();
  });

  it("calcule les indicateurs clés", () => {
    const i = indicateurs(N);
    expect(i.chiffreAffaires).toBe(100_000_000);
    expect(i.margeBrute).toBe(40_000_000);
    expect(i.tauxMargeBrute).toBe(40);
    expect(i.poidsPersonnel).toBe(15);
    expect(i.resultat).toBe(21_000_000);
    expect(i.delaiClientsJours).toBe(92);
  });

  it("seuil : 1 % du chiffre d'affaires, jamais sous 100 000", () => {
    expect(seuilRevue(N)).toBe(1_000_000);
    expect(seuilRevue([{ numero: "701", intitule: "", debit: 0, credit: 1_000_000 }])).toBe(100_000);
  });

  it("ne retient que les variations significatives, avec leur motif", () => {
    const r = comparerBalances(N, N1);
    const clients = r.cycles.find((c) => c.id === "clients")!;
    expect(clients.comptesSignificatifs.map((c) => c.numero)).toEqual(["411100"]);
    expect(clients.comptesSignificatifs[0].motif).toBe("hausse");
    expect(clients.comptesSignificatifs[0].variationPct).toBe(150);
    // Salaires : +3 % seulement, sous le seuil de variation relative.
    expect(r.cycles.find((c) => c.id === "personnel")!.comptesSignificatifs).toHaveLength(0);
    const fournisseurs = r.cycles.find((c) => c.id === "fournisseurs")!;
    expect(fournisseurs.comptesSignificatifs.find((c) => c.numero === "622200")?.motif).toBe("nouveau");
    expect(r.cycles.find((c) => c.id === "tresorerie")!.comptesSignificatifs[0].motif).toBe("changement_de_sens");
  });

  it("lit le JSON stocké en ignorant les lignes sans numéro", () => {
    expect(lignesBalance([{ numero: 401, intitule: "F", debit: "10", credit: null }, { foo: 1 }])).toEqual([{ numero: "401", intitule: "F", debit: 10, credit: 0 }]);
    expect(lignesBalance(null)).toEqual([]);
  });
});
