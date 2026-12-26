import { describe, expect, it } from "vitest";
import { syntheseEtablissements } from "@/lib/compta/etablissements";

describe("multi-établissements", () => {
  const etabs = [{ id: "t", code: "THIES", libelle: "Agence de Thiès" }, { id: "s", code: "STL", libelle: "Agence de Saint-Louis" }];
  const lignes = [
    { ecritureId: "1", compte: "701100", debit: 0, credit: 5_000_000 }, { ecritureId: "1", compte: "521000", debit: 5_000_000, credit: 0 },
    { ecritureId: "2", compte: "601100", debit: 3_000_000, credit: 0 }, { ecritureId: "2", compte: "521000", debit: 0, credit: 3_000_000 },
    { ecritureId: "3", compte: "622000", debit: 800_000, credit: 0 }, { ecritureId: "3", compte: "571000", debit: 0, credit: 800_000 },
    // transfert de marchandises Thiès → Saint-Louis, enregistré des deux côtés
    { ecritureId: "4", compte: "186000", debit: 0, credit: 400_000 }, { ecritureId: "4", compte: "521000", debit: 400_000, credit: 0 },
    { ecritureId: "5", compte: "186000", debit: 400_000, credit: 0 }, { ecritureId: "5", compte: "521000", debit: 0, credit: 400_000 },
  ];
  const rattach = new Map<string, string | null>([["1", "t"], ["2", "t"], ["3", null], ["4", "t"], ["5", "s"]]);
  it("calcule le résultat par établissement et la somme société", () => {
    const r = syntheseEtablissements(lignes, rattach, etabs);
    const par = Object.fromEntries(r.parEtablissement.map((e) => [e.id, e.resultat]));
    expect(par).toEqual({ t: 2_000_000, s: 0, SIEGE: -800_000 });
    expect(r.resultatTotal).toBe(1_200_000);
    expect(r.liaison.equilibre).toBe(true);
  });
  it("signale une liaison enregistrée d'un seul côté", () => {
    const r = syntheseEtablissements(lignes.filter((l) => l.ecritureId !== "5"), rattach, etabs);
    expect(r.liaison.equilibre).toBe(false);
    expect(r.liaison.total).toBe(-400_000);
  });
});
