import { describe, expect, it } from "vitest";
import { avancerEcheance, premiereEcheance, totauxProposition, validerLignes } from "@/lib/propositions/regles";

describe("propositions et abonnements", () => {
  it("valide les lignes et calcule les totaux", () => {
    expect(validerLignes([{ designation: "", frequence: "MENSUEL", montantHT: 10 }])).toBeNull();
    const l = validerLignes([{ designation: "Tenue", frequence: "MENSUEL", montantHT: 150000 }, { designation: "Bilan", frequence: "ANNUEL", montantHT: 600000 }, { designation: "Reprise", frequence: "PONCTUEL", montantHT: 500000 }])!;
    expect(totauxProposition(l)).toEqual({ annuelHT: 2_400_000, ponctuelHT: 500_000, mensuelEquivalentHT: 200_000, premiereAnneeHT: 2_900_000, premiereAnneeTTC: 3_422_000 });
  });

  it("avance l'échéance et revalorise à l'anniversaire", () => {
    const debut = premiereEcheance(new Date("2026-12-17T10:00:00Z"));
    expect(debut.toISOString().slice(0, 10)).toBe("2027-01-01");
    let e: { prochaineDate: Date; frequence: "MENSUEL"; montantHT: number; revalorisationPct: number; dateAnniversaire: Date | null } = { prochaineDate: debut, frequence: "MENSUEL", montantHT: 100_000, revalorisationPct: 5, dateAnniversaire: new Date("2028-01-01T00:00:00Z") };
    for (let i = 0; i < 11; i++) { const s = avancerEcheance(e); expect(s.revalorise).toBe(false); e = { ...e, ...s }; }
    const s = avancerEcheance(e);
    expect(s.prochaineDate.toISOString().slice(0, 10)).toBe("2028-01-01");
    expect(s.montantHT).toBe(105_000);
    expect(s.dateAnniversaire?.toISOString().slice(0, 10)).toBe("2029-01-01");
  });
});
