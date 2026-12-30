import { describe, expect, it } from "vitest";
import { chercherAide } from "@/lib/agents/aide";

describe("assistant d'aide", () => {
  it("comprend une question en langage courant", () => {
    const r = chercherAide("Comment je fais pour déclarer la TVA du mois ?");
    expect(r.ecrans.some((e) => e.href.startsWith("/fiscalite"))).toBe(true);
    expect(r.parcours[0]?.id).toBe("declarer-la-tva");
  });
  it("utilise les synonymes métier", () => {
    expect(chercherAide("payer les salaires").ecrans.some((e) => e.href.startsWith("/payroll") || e.href === "/mobile-money/bulk-payout")).toBe(true);
    expect(chercherAide("importer mes relevés de banque").ecrans.some((e) => e.href === "/comptabilite/releves-bancaires")).toBe(true);
  });
  it("ne renvoie rien pour une question vide de sens", () => {
    expect(chercherAide("comment faire ?").ecrans).toEqual([]);
  });
});
