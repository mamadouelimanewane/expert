import { describe, expect, it } from "vitest";
import { planifier, seuilGroupePropose } from "@/lib/audit/isa600";
import { positionner, quartiles, ratiosDepuisFlux } from "@/lib/benchmark/portefeuille";

describe("audit de groupe ISA 600", () => {
  const comps = [
    { nom: "Mère", chiffreAffaires: 6_000_000_000, totalActif: 9e9, resultat: 5e8 },
    { nom: "Filiale CI", chiffreAffaires: 2_500_000_000, totalActif: 3e9, resultat: 2e8 },
    { nom: "Filiale ML", chiffreAffaires: 1_000_000_000, totalActif: 1e9, resultat: 5e7, risqueSignificatif: true },
    { nom: "Filiale BF", chiffreAffaires: 500_000_000, totalActif: 4e8, resultat: 1e7 },
  ];
  it("identifie les composantes significatives et leurs seuils", () => {
    expect(seuilGroupePropose(comps, "CA")).toBe(100_000_000);
    const r = planifier(comps, { referentiel: "CA", seuilGroupe: 100_000_000 });
    const parNom = Object.fromEntries(r.plan.map((c) => [c.nom, c]));
    expect(parNom["Mère"]).toMatchObject({ part: 60, significative: true, etendue: "AUDIT_COMPLET", seuilComposante: 50_000_000, seuilTravail: 37_500_000 });
    expect(parNom["Filiale CI"].etendue).toBe("AUDIT_COMPLET");
    expect(parNom["Filiale ML"]).toMatchObject({ significative: true, etendue: "PROCEDURES_SPECIFIQUES", seuilComposante: 60_000_000 });
    expect(parNom["Filiale BF"]).toMatchObject({ significative: false, etendue: "REVUE_ANALYTIQUE", seuilComposante: null });
    expect(r.couverture).toBe(85);
    expect(r.alertes).toHaveLength(0);
  });
});

describe("benchmark du portefeuille", () => {
  it("calcule les ratios et positionne le dossier", () => {
    const r = ratiosDepuisFlux([
      { debitCompte: "521000", creditCompte: "701000", montant: 1000 },
      { debitCompte: "601000", creditCompte: "401000", montant: 600 },
      { debitCompte: "661000", creditCompte: "421000", montant: 200 },
    ]);
    expect(r).toEqual({ chiffreAffaires: 1000, tauxMargeBrute: 40, poidsPersonnel: 20, poidsChargesExternes: 0, tauxResultat: 20 });
    expect(quartiles([10, 20, 30, 40, 50])).toEqual({ q1: 20, mediane: 30, q3: 40, n: 5 });
    const pairs = [25, 30, 35, 45, 50].map((m) => ({ chiffreAffaires: 1, tauxMargeBrute: m, poidsPersonnel: 10, poidsChargesExternes: 10, tauxResultat: 5 }));
    const pos = positionner(r, pairs);
    expect(pos.find((p) => p.cle === "tauxMargeBrute")?.appreciation).toBe("dans_la_norme");
    expect(pos.find((p) => p.cle === "poidsPersonnel")?.appreciation).toBe("a_surveiller");
  });
});
