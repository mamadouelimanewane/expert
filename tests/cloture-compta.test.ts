import { describe, expect, it } from "vitest";
import { affectationResultat, ecritureImpot, ecritureProvisionChange, etapesCloture } from "@/lib/compta/cloture";
import { controlerEcriture } from "@/lib/compta/journal";

const ok = (lignes: Parameters<typeof controlerEcriture>[0]["lignes"]) => controlerEcriture({ date: "2028-06-30", libelle: "x", journal: "OD", lignes }, [], ["OD"]);
describe("fin d'exercice", () => {
  it("impôt et provision", () => {
    expect(ecritureImpot(900000, false).map((l) => l.compte)).toEqual(["891100", "441100"]);
    expect(ecritureImpot(500000, true)[0].compte).toBe("895000");
    expect(ok(ecritureProvisionChange(30000))).toEqual([]);
  });
  it("affectation : réserve légale plafonnée, pertes antérieures apurées", () => {
    const a = affectationResultat({ resultat: 10_000_000, capital: 10_000_000, reserveLegale: 1_800_000, reportDebiteur: 1_000_000, dividendes: 3_000_000 });
    expect(a.erreur).toBeNull();
    expect(a.detail).toMatchObject({ apurement: 1_000_000, base: 9_000_000, plafondLegal: 200_000, legale: 200_000, report: 5_800_000 });
    expect(ok(a.lignes)).toEqual([]);
    expect(affectationResultat({ resultat: 1_000_000, capital: 1e8, reserveLegale: 0, reportDebiteur: 0 }).detail).toMatchObject({ legale: 100_000, report: 900_000 });
    expect(affectationResultat({ resultat: 1_000_000, capital: 1e8, reserveLegale: 0, reportDebiteur: 0, dividendes: 2_000_000 }).erreur).toBeTruthy();
    expect(ok(affectationResultat({ resultat: -400_000, capital: 1e6, reserveLegale: 0, reportDebiteur: 0 }).lignes)).toEqual([]);
  });
  it("liste de contrôle", () => {
    const e = etapesCloture({ brouillons: 1, bloquants: 0, alertes: 2, relevesNonRapproches: 0, immobilisations: 0, dotationsFaites: false, comptesStock: false, stocksFaits: false, lignesDevise: false, ecartsFaits: false, paieSansEcriture: 0, inventaire: 0, impotComptabilise: false, resultatAvantImpot: 1, moisOuverts: 3, cloture: false });
    expect(e.find((x) => x.code === "BROUILLONS")?.etat).toBe("A_FAIRE");
    expect(e.find((x) => x.code === "DOTATIONS")?.etat).toBe("SANS_OBJET");
    expect(e.find((x) => x.code === "REVISION")?.etat).toBe("ALERTE");
  });
});
