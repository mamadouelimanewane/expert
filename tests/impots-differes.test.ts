import { describe, expect, it } from "vitest";
import { impotsDifferes, incidenceResultat } from "@/lib/consolidation/impots-differes";

describe("impôts différés en consolidation", () => {
  const elims = [
    // marge interne sur stock détenu par l'acheteur (taux 25 %)
    { id: "1", type: "Marge sur stocks", debitAccount: "701000", creditAccount: "311000", amount: 2_000_000, buyerEntityId: "ci", sellerEntityId: "sn" },
    // ventes / achats internes : sans incidence
    { id: "2", type: "Ventes/Achats", debitAccount: "701000", creditAccount: "601000", amount: 10_000_000, buyerEntityId: "ci", sellerEntityId: "sn" },
    // dividendes internes : permanente
    { id: "3", type: "Dividendes", debitAccount: "771000", creditAccount: "118000", amount: 5_000_000, buyerEntityId: null, sellerEntityId: "sn" },
  ];
  it("classe les éliminations et calcule l'impôt différé au taux de l'entité qui détient l'actif", () => {
    expect(incidenceResultat(elims[0])).toBe(-2_000_000);
    expect(incidenceResultat(elims[1])).toBe(0);
    const r = impotsDifferes(elims, [], new Map([["ci", 25], ["sn", 30]]), 30);
    expect(r.lignes.map((l) => l.nature)).toEqual(["TEMPORAIRE", "SANS_INCIDENCE", "PERMANENTE"]);
    expect(r.ida).toBe(500_000);
    expect(r.idp).toBe(0);
  });
  it("ajoute les retraitements manuels", () => {
    const r = impotsDifferes([], [{ id: "m", libelle: "Crédit-bail retraité", entityId: null, base: 1_000_000, sens: "PASSIF" }], new Map(), 30);
    expect(r.idp).toBe(300_000);
    expect(r.net).toBe(-300_000);
  });
});
