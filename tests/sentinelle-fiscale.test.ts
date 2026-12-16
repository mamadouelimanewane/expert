import { describe, expect, it } from "vitest";
import { analyserDossier, douzeDerniersMois, scoreRisque, type DonneesSentinelle } from "@/lib/fiscalite/sentinelle";

const base = (o: Partial<DonneesSentinelle> = {}): DonneesSentinelle => ({
  aujourdHui: new Date("2026-12-16T00:00:00Z"), regime: "REEL_NORMAL", pays: "SN", activiteServices: false,
  ventesParMois: {}, encaissementsMobileParMois: {}, declarations: [], attente: [], ...o,
});

describe("sentinelle fiscale", () => {
  it("prend les 12 mois clos", () => {
    const m = douzeDerniersMois(new Date("2026-12-16T00:00:00Z"));
    expect([m[0], m[11], m.length]).toEqual(["2025-12", "2026-11", 12]);
  });

  it("signale une déclaration en retard, critique au-delà de 30 jours", () => {
    const a = analyserDossier(base({ declarations: [{ type: "TVA", periode: "2026-10", echeance: new Date("2026-11-15"), deposee: false, montant: 180000 }] }));
    expect(a[0].code).toBe("DECLARATION_EN_RETARD");
    expect(a[0].gravite).toBe("CRITIQUE");
  });

  it("CGU : seuil biens dépassé, seuil services proche", () => {
    const ventes = Object.fromEntries(douzeDerniersMois(new Date("2026-12-16")).map((m) => [m, 4_500_000]));
    expect(analyserDossier(base({ regime: "CME", ventesParMois: ventes })).map((a) => a.code)).toEqual(["SEUIL_CGU_DEPASSE"]);
    const petites = Object.fromEntries(douzeDerniersMois(new Date("2026-12-16")).map((m) => [m, 1_800_000]));
    expect(analyserDossier(base({ regime: "MICRO_ENTREPRISE", activiteServices: true, ventesParMois: petites })).map((a) => a.code)).toEqual(["SEUIL_CGU_PROCHE"]);
  });

  it("régime réel : ventes sans TVA déclarée", () => {
    const a = analyserDossier(base({ ventesParMois: { "2026-11": 3_000_000 } }));
    expect(a.map((x) => x.code)).toEqual(["TVA_NON_DECLAREE"]);
  });

  it("écart entre encaissements mobile money et ventes", () => {
    const a = analyserDossier(base({ regime: "CME", ventesParMois: { "2026-11": 1_000_000 }, encaissementsMobileParMois: { "2026-11": 4_000_000 } }));
    expect(a.map((x) => [x.code, x.gravite])).toEqual([["ENCAISSEMENTS_NON_DECLARES", "ELEVEE"]]);
  });

  it("compte d'attente ancien et score", () => {
    const a = analyserDossier(base({ regime: "CME", attente: [{ date: "2026-09-01", montant: 50_000 }, { date: "2026-12-10", montant: 9_000 }] }));
    expect(a.map((x) => x.code)).toEqual(["COMPTE_ATTENTE_ANCIEN"]);
    expect(a[0].constat).toContain("1 paiement(s)");
    expect(scoreRisque(a)).toBe(8);
    expect(scoreRisque([])).toBe(0);
  });
});
