import { describe, expect, it } from "vitest";
import { cacObligatoire, echantillonAleatoire, echantillonUnitesMonetaires, echeancesMandat, indicateursBalance, normaliserForme, opportuniteMandat, seuils } from "@/lib/cac/regles";

describe("CAC — obligation de nomination", () => {
  it("SA toujours ; SARL au-delà de deux seuils sur trois", () => {
    expect(cacObligatoire("SA", { totalBilan: 1, chiffreAffaires: 1, effectif: 1 }).obligatoire).toBe(true);
    expect(cacObligatoire("SARL", { totalBilan: 200e6, chiffreAffaires: 300e6, effectif: 10 }).obligatoire).toBe(true);
    expect(cacObligatoire("SARL", { totalBilan: 200e6, chiffreAffaires: 100e6, effectif: 10 }).obligatoire).toBe(false);
    expect(cacObligatoire("SARL", { totalBilan: 200e6, chiffreAffaires: null, effectif: null }).obligatoire).toBeNull();
    expect(cacObligatoire("SARL", { totalBilan: 125e6, chiffreAffaires: 250e6, effectif: 50 }).obligatoire).toBe(false);
    expect(cacObligatoire("GIE", { totalBilan: 1e9, chiffreAffaires: 1e9, effectif: 500 }).obligatoire).toBe(false);
    expect(normaliserForme("S.A.R.L.")).toBe("SARL");
  });

  it("indépendance : pas de mandat si le cabinet tient la comptabilité", () => {
    const o = cacObligatoire("SA", { totalBilan: null, chiffreAffaires: null, effectif: null });
    expect(opportuniteMandat(o, { aDejaUnCac: false, cabinetTientLaCompta: true, cabinetEstDejaCac: false }).statut).toBe("INCOMPATIBLE");
    expect(opportuniteMandat(o, { aDejaUnCac: false, cabinetTientLaCompta: false, cabinetEstDejaCac: false }).statut).toBe("A_PROPOSER");
  });

  it("indicateurs tirés de la balance : actif net et chiffre d'affaires", () => {
    const r = indicateursBalance([
      { numero: "241000", debit: 100e6, credit: 0 }, { numero: "284100", debit: 0, credit: 40e6 },
      { numero: "311000", debit: 20e6, credit: 0 }, { numero: "411000", debit: 30e6, credit: 0 },
      { numero: "401000", debit: 0, credit: 25e6 }, { numero: "521000", debit: 15e6, credit: 0 },
      { numero: "701000", debit: 0, credit: 300e6 }, { numero: "601000", debit: 200e6, credit: 0 },
    ]);
    expect(r).toEqual({ totalBilan: 125e6, chiffreAffaires: 300e6 });
  });
});

describe("CAC — mandats et seuils", () => {
  it("échéances : AG à 6 mois, rapports 15 jours avant, renouvellement", () => {
    const e = echeancesMandat({ premierExercice: 2025, nbExercices: 3, moisCloture: 12, jourCloture: 31 }, new Date("2026-12-17T00:00:00Z"));
    expect(e.exercices.map((x) => x.statut)).toEqual(["PASSE", "A_VENIR", "A_VENIR"]);
    expect(e.exercices[0].ag.toISOString().slice(0, 10)).toBe("2026-07-01");
    expect(e.exercices[0].rapports.toISOString().slice(0, 10)).toBe("2026-06-16");
    expect(e.renouvellementAPreparer).toBe(false);
    expect(echeancesMandat({ premierExercice: 2021, nbExercices: 6, moisCloture: 12, jourCloture: 31 }, new Date("2026-12-17T00:00:00Z")).renouvellementAPreparer).toBe(true);
  });

  it("seuil de signification et seuil de planification selon le risque", () => {
    const s = seuils("RESULTAT", 80_000_000, 5, "MOYEN");
    expect(s).toMatchObject({ signification: 4_000_000, seuilPlanification: 2_600_000, anomaliesInsignifiantes: 200_000, horsFourchette: false });
    expect(seuils("CHIFFRE_AFFAIRES", 1e9, 3, "ELEVE").horsFourchette).toBe(true);
  });

  it("échantillonnage en unités monétaires : éléments clés et tirage reproductible", () => {
    const pop = [{ id: "A", montant: 5_000_000 }, ...Array.from({ length: 200 }, (_, i) => ({ id: `F${i}`, montant: 100_000 + i * 1000 }))];
    const a = echantillonUnitesMonetaires(pop, 3_000_000, 95, 42);
    const b = echantillonUnitesMonetaires(pop, 3_000_000, 95, 42);
    expect(a.intervalle).toBe(1_000_000);
    expect(a.selection.find((x) => x.id === "A")?.motif).toMatch(/clé/);
    expect(a.selection.map((x) => x.id)).toEqual(b.selection.map((x) => x.id));
    expect(a.selection.length).toBeGreaterThan(20);
    expect(echantillonAleatoire([1, 2, 3, 4, 5], 2, 7)).toEqual(echantillonAleatoire([1, 2, 3, 4, 5], 2, 7));
  });
});
