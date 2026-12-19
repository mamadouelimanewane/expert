import { describe, expect, it } from "vitest";
import { classer, tableauFlux, estANouveau } from "@/lib/ebnl/tft";

describe("SYCEBNL — tableau des flux de trésorerie", () => {
  it("classe les mouvements selon la contrepartie", () => {
    expect(classer("7011", true)).toBe("FA");
    expect(classer("711", true)).toBe("FB");
    expect(classer("7041", true)).toBe("FC");
    expect(classer("706", true)).toBe("FD");
    expect(classer("411", true)).toBe("FE");
    expect(classer("401", false)).toBe("FF");
    expect(classer("422", false)).toBe("FG");
    expect(classer("2441", false)).toBe("FI");
    expect(classer("141", true)).toBe("FN");
    expect(classer("162", true)).toBe("FM");
    expect(classer("181", false)).toBe("FQ");
    expect(classer("447", false)).toBe("FH");
    expect(estANouveau("Report à nouveau banque")).toBe(true);
  });
  it("va de la trésorerie d'ouverture à la clôture, contrôle compris", () => {
    const e = [
      { date: "2026-12-31", debitCompte: "521", creditCompte: "101", montant: 500 },
      { date: "2027-01-01", libelle: "À nouveaux", debitCompte: "571", creditCompte: "121", montant: 100 },
      { date: "2027-02-01", debitCompte: "521", creditCompte: "7011", montant: 300 },
      { date: "2027-03-01", debitCompte: "521", creditCompte: "7041", montant: 200 },
      { date: "2027-03-15", debitCompte: "605", creditCompte: "521", montant: 150 },
      { date: "2027-04-01", debitCompte: "571", creditCompte: "521", montant: 50 },
      { date: "2027-05-01", debitCompte: "2441", creditCompte: "521", montant: 400 },
      { date: "2027-06-01", debitCompte: "521", creditCompte: "141", montant: 400 },
      { date: "2027-07-01", debitCompte: "605", creditCompte: "401", montant: 999 },
      { date: "2028-01-05", debitCompte: "521", creditCompte: "7011", montant: 77 },
    ];
    const t = tableauFlux(e, 2027);
    const m = (r: string) => t.lignes.find((l) => l.ref === r)!.montant;
    expect(m("ZA")).toBe(100); // les à-nouveaux priment sur le cumul antérieur
    expect(t.ouvertureDepuis).toBe("A_NOUVEAUX");
    expect([m("FA"), m("FC"), m("FF"), m("FI"), m("FN")]).toEqual([300, 200, -150, -400, 400]);
    expect([m("ZB"), m("ZC"), m("ZD"), m("ZF"), m("ZG")]).toEqual([350, -400, 400, 350, 450]);
    expect(t).toMatchObject({ controle: 450, ecart: 0 });
    expect(tableauFlux(e.filter((x) => !x.libelle), 2027).lignes[0].montant).toBe(500);
  });
});
