import { describe, expect, it } from "vitest";
import { detecterOpportunites } from "@/lib/portefeuille/detecteur-missions";
import { douzeDerniersMois, type DonneesSentinelle } from "@/lib/fiscalite/sentinelle";

const ref = new Date("2026-12-16T00:00:00Z");
const mois = douzeDerniersMois(ref);
const base = (o: Partial<DonneesSentinelle> = {}): DonneesSentinelle => ({
  aujourdHui: ref, regime: "REEL_NORMAL", pays: "SN", activiteServices: false,
  ventesParMois: {}, encaissementsMobileParMois: {}, declarations: [], attente: [], ...o,
});

describe("détecteur de missions", () => {
  it("rien à proposer sur un dossier vide", () => {
    expect(detecterOpportunites(base(), [])).toEqual([]);
  });

  it("passage au régime réel près du seuil de la CGU", () => {
    const ventes = Object.fromEntries(mois.map((m) => [m, 3_500_000]));
    const codes = detecterOpportunites(base({ regime: "CME", ventesParMois: ventes }), ["TENUE_COMPTABLE"]).map((o) => o.code);
    expect(codes).toEqual(["PASSAGE_REGIME_REEL"]);
  });

  it("financement sur flux mobile money réguliers, croissance, retards", () => {
    const flux = Object.fromEntries(mois.slice(4).map((m) => [m, 1_000_000]));
    const ventes = { [mois[6]]: 1_000_000, [mois[7]]: 1_000_000, [mois[8]]: 1_000_000, [mois[9]]: 2_000_000, [mois[10]]: 2_000_000, [mois[11]]: 2_000_000 };
    const decl = [1, 2].map((i) => ({ type: "TVA", periode: mois[i], echeance: new Date("2026-03-15"), deposee: false, montant: null }));
    const codes = detecterOpportunites(base({ encaissementsMobileParMois: flux, ventesParMois: ventes, declarations: decl }), []).map((o) => o.code);
    expect(codes).toEqual(["MISSION_DECLARATIVE", "DOSSIER_FINANCEMENT", "PREVISIONNEL_CROISSANCE", "LETTRE_MISSION_TENUE"]);
  });

  it("ne propose pas une mission déjà en cours", () => {
    const ventes = { [mois[11]]: 500_000 };
    expect(detecterOpportunites(base({ ventesParMois: ventes }), ["TENUE_COMPTABLE"])).toEqual([]);
  });
});
