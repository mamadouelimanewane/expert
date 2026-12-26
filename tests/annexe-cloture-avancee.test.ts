import { describe, expect, it } from "vitest";
import { notesSyscohada, soldeFamille, variationCapitauxPropres, type LigneAnnexe } from "@/lib/compta/annexe-syscohada";
import { acomptesVerses, ajustementDepreciationImmo, ajustementProvision, balanceAgee, compteDepreciationImmo, controlerComposants, ecritureReevaluation, rapprochementRegistre, seuilsSuggeres, significativite, situationImpot, syntheseEngagements, ECHEANCES_ACOMPTES_DEFAUT } from "@/lib/compta/cloture-avancee";

const l = (compte: string, debit: number, credit: number, an = false): LigneAnnexe => ({ compte, debit, credit, an });

describe("notes annexes SYSCOHADA", () => {
  const n = [
    l("101000", 0, 10_000_000, true), l("111000", 0, 500_000, true), l("521100", 12_000_000, 0, true), l("241000", 3_000_000, 0, true), l("284000", 0, 600_000, true),
    l("411001", 2_000_000, 0), l("411002", 0, 300_000), l("701100", 0, 8_000_000), l("601100", 4_000_000, 0), l("661100", 1_500_000, 0),
    l("521100", 0, 2_500_000), l("521200", 0, 400_000), l("241000", 1_000_000, 0), l("284000", 0, 300_000),
  ];
  it("ne compense pas un client débiteur et un client créditeur", () => {
    expect(soldeFamille(n, { libelle: "", comptes: ["411"], sens: "D", filtre: "debiteurs" })).toBe(2_000_000);
    expect(soldeFamille(n, { libelle: "", comptes: ["52"], sens: "C", filtre: "crediteurs" })).toBe(400_000);
  });
  const notes = notesSyscohada(n, null, { impotExercice: 600_000, resultatFiscal: 2_000_000 });
  it("produit les notes dans l'ordre, calculées et déclaratives", () => {
    const nums = notes.map((x) => x.numero);
    expect(nums.indexOf("1")).toBeLessThan(nums.indexOf("3A"));
    expect(nums.indexOf("3A")).toBeLessThan(nums.indexOf("6"));
    expect(nums.indexOf("16A")).toBeLessThan(nums.indexOf("16B"));
    expect(nums).toContain("34");
    expect(nums).toContain("37");
    const n21 = notes.find((x) => x.numero === "21");
    expect(n21?.type === "calculee" && n21.total.n).toBe(8_000_000);
    const n3a = notes.find((x) => x.numero === "3A");
    expect(n3a?.type === "tableau" && n3a.lignes.find((x) => x.libelle.startsWith("Matériel"))?.valeurs).toEqual([3_000_000, 1_000_000, 0, 4_000_000]);
    const n3c = notes.find((x) => x.numero === "3C");
    expect(n3c?.type === "tableau" && n3c.lignes.find((x) => x.libelle.startsWith("Matériel"))?.valeurs).toEqual([600_000, 300_000, 0, 900_000]);
  });
  it("calcule la variation des capitaux propres", () => {
    const v = variationCapitauxPropres([...n, { compte: "131000", debit: 2_000_000, credit: 0, affectation: true }, { compte: "111000", debit: 0, credit: 200_000, affectation: true }, { compte: "121000", debit: 0, credit: 1_800_000, affectation: true }]);
    expect(v.resultatExercice).toBe(2_500_000);
    expect(v.postes.find((p) => p.libelle === "Capital")?.cloture).toBe(10_000_000);
    expect(v.postes.find((p) => p.libelle === "Réserve légale")?.cloture).toBe(700_000);
    expect(v.total.affectation).toBe(0);
  });
});

describe("clôture approfondie", () => {
  it("calcule acomptes, solde et échéancier", () => {
    expect(acomptesVerses([{ compte: "441000", debit: 300_000, credit: 0 }, { compte: "441000", debit: 100_000, credit: 0, an: true }, { compte: "441000", debit: 50_000, credit: 0, impotCloture: true }])).toBe(300_000);
    const s = situationImpot({ impotDu: 900_000, acomptes: 300_000, impotReference: 900_000, fin: new Date("2026-12-31T00:00:00Z"), echeances: ECHEANCES_ACOMPTES_DEFAUT.SN });
    expect(s.aPayer).toBe(600_000);
    expect(s.echeancier[0]).toEqual({ rang: 1, date: "2027-02-15", montant: 300_000 });
  });
  it("ajuste une provision dans les deux sens", () => {
    expect(ajustementProvision({ libelle: "Litige X", compte: "191000", typeCharge: "EXPLOITATION", estimation: 500_000, dejaComptabilise: 200_000 }).lignes[0]).toMatchObject({ compte: "691000", debit: 300_000 });
    const rep = ajustementProvision({ libelle: "Litige X", compte: "191000", typeCharge: "EXPLOITATION", estimation: 0, dejaComptabilise: 200_000 });
    expect(rep.sens).toBe("REPRISE");
    expect(rep.lignes[1]).toMatchObject({ compte: "791000", credit: 200_000 });
  });
  it("synthétise les engagements et les sûretés réelles", () => {
    const s = syntheseEngagements([{ sens: "DONNE", nature: "HYPOTHEQUE", beneficiaire: "Banque A", montant: 50_000_000, echeance: null, actif: true }, { sens: "RECU", nature: "CAUTION", beneficiaire: "Client", montant: 1_000_000, echeance: new Date("2020-01-01"), actif: true }], new Date("2026-12-31"));
    expect(s.suretes).toHaveLength(1);
    expect(s.totalRecus).toBe(0);
  });
  it("gère réévaluation, dépréciation, composants et rapprochement", () => {
    expect(compteDepreciationImmo("231500")).toBe("293000");
    expect(ecritureReevaluation("231000", 1_000_000, "Immeuble")[1].compte).toBe("106000");
    expect(ajustementDepreciationImmo({ compteImmo: "245000", libelle: "Camion", vnc: 5_000_000, valeurActuelle: 3_000_000, depreciationExistante: 0 }).lignes[1]).toMatchObject({ compte: "294000", credit: 2_000_000 });
    expect(controlerComposants(10_000_000, [{ libelle: "Toiture", valeur: 2_000_000, dureeAnnees: 15 }])).toBeNull();
    expect(controlerComposants(1_000, [{ libelle: "Tout", valeur: 1_000, dureeAnnees: 5 }])).not.toBeNull();
    const rap = rapprochementRegistre([{ compte: "245000", brutFin: 4_000_000, amortFin: 900_000 }], [{ compte: "245100", debit: 4_500_000, credit: 0 }, { compte: "284500", debit: 0, credit: 900_000 }]);
    expect(rap[0]).toMatchObject({ racine: "245", ecartBrut: 500_000, ecartAmort: 0 });
  });
  it("établit une balance âgée en imputant les règlements sur les plus anciennes factures", () => {
    const arrete = new Date("2026-12-31T00:00:00Z");
    const b = balanceAgee([
      { tiersId: "a", compte: "411001", debit: 1_000, credit: 0, date: new Date("2025-06-01T00:00:00Z") },
      { tiersId: "a", compte: "411001", debit: 500, credit: 0, date: new Date("2026-12-20T00:00:00Z") },
      { tiersId: "a", compte: "411001", debit: 0, credit: 600, date: new Date("2026-12-22T00:00:00Z") },
    ], new Map([["a", "Client A"]]), arrete, "CLIENT");
    expect(b.lignes[0].tranches).toEqual([500, 0, 0, 0, 0, 400]);
    expect(b.total).toBe(900);
  });
  it("propose un seuil de signification", () => {
    const s = seuilsSuggeres({ chiffreAffaires: 100_000_000, resultatAvantImpot: 8_000_000, totalBilan: 60_000_000 });
    expect(s.propose).toBe(400_000);
    expect(significativite(500_000, s.propose, s.insignifiant)).toBe("SIGNIFICATIF");
    expect(significativite(10_000, s.propose, s.insignifiant)).toBe("INSIGNIFIANT");
  });
});
