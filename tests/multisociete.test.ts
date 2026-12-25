import { describe, it, expect } from "vitest";
import { reciprocites, lignesMiroir, ressemblanceNoms } from "@/lib/compta/multisociete";

describe("Multisociété", () => {
  it("rapproche les soldes réciproques", () => {
    const r = reciprocites([{ de: "A", vers: "B", solde: 118000 }, { de: "B", vers: "A", solde: -100000 }]);
    expect(r).toEqual([{ a: "A", b: "B", soldeAchezB: 118000, soldeBchezA: -100000, ecart: 18000 }]);
  });
  it("propose l'écriture miroir d'une vente", () => {
    const m = lignesMiroir([
      { compte: "411100", tiersId: "tB", debit: 118000, credit: 0, libelle: "F1" },
      { compte: "701100", debit: 0, credit: 100000, libelle: "F1" },
      { compte: "443100", debit: 0, credit: 18000, libelle: "F1" },
    ], { tiersLieA: "tB", tiersMiroir: "tA", comptes: { clients: "411100", fournisseurs: "401100", achats: "601100", ventes: "701100", tvaCollectee: "443100", tvaDeductible: "445200", banque: "521100" } });
    expect(m.map((l) => [l.compte, l.tiersId, l.debit, l.credit])).toEqual([["401100", "tA", 0, 118000], ["601100", null, 100000, 0], ["445200", null, 18000, 0]]);
  });
  it("reconnaît une société du groupe dans un nom de tiers", () => {
    expect(ressemblanceNoms("SOCIETE SAHEL DISTRIBUTION SARL", "Sahel Distribution")).toBe(1);
    expect(ressemblanceNoms("Senelec", "Sahel Distribution")).toBe(0);
  });
});
