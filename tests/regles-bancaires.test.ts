import { describe, it, expect } from "vitest";
import { regleApplicable, lignesDepuisRegle, reglesAProposer, motifDe, type Regle } from "@/lib/compta/regles-bancaires";

const R = (o: Partial<Regle>): Regle => ({ id: "r", clientId: "c", motif: "senelec", sens: "TOUS", compte: "605200", tiersId: null, tauxTVA: 0, libelle: null, priorite: 0, actif: true, ...o });

describe("Règles bancaires", () => {
  it("motif sur mots entiers, dossier avant cabinet, motif le plus long", () => {
    const regles = [R({ id: "cab", clientId: null, compte: "605100" }), R({ id: "dos" }), R({ id: "long", motif: "senelec woyofal", compte: "605300", clientId: null })];
    expect(regleApplicable({ libelle: "PRLV SENELEC 12345", sens: "OUT" }, regles)?.id).toBe("dos");
    expect(regleApplicable({ libelle: "PRLV SENELECX", sens: "OUT" }, regles)).toBeNull();
    expect(regleApplicable({ libelle: "Orange", sens: "OUT" }, regles)).toBeNull();
  });
  it("TVA séparée et écriture équilibrée", () => {
    const l = lignesDepuisRegle(R({ tauxTVA: 18 }), { libelle: "Senelec", sens: "OUT", montant: 11800 }, "521100", { deductible: "445200", collectee: "443100" });
    expect(l.map((x) => [x.compte, x.debit, x.credit])).toEqual([["605200", 10000, 0], ["445200", 1800, 0], ["521100", 0, 11800]]);
  });
  it("propose une règle après trois rapprochements identiques", () => {
    expect(motifDe("PRLV SEPA SENELEC FACT 0923")).toBe("senelec fact");
    const obs = [1, 2, 3].map((i) => ({ libelle: `PRLV SENELEC FACT ${i}`, sens: "OUT", compte: "605200" }));
    expect(reglesAProposer(obs, [])).toEqual([{ motif: "senelec fact", sens: "OUT", compte: "605200", occurrences: 3 }]);
  });
});
