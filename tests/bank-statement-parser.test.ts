import { describe, expect, it } from "vitest";
import { analyserReleveBancaire, EXEMPLES_RELEVES } from "@/lib/ohada/bank-statement-parser";

describe("parseur universel de relevés bancaires UEMOA/MT940", () => {
  it("détecte CBAO et neutralise les doublons identiques", () => {
    const res = analyserReleveBancaire(EXEMPLES_RELEVES.CBAO);
    expect(res.formatDetecte).toBe("CBAO_SN");
    expect(res.nbDoublons).toBe(1);
    expect(res.lignesUniques.length).toBe(5);
    expect(res.totalCredits).toBe(2_750_000);
    expect(res.totalDebits).toBe(485_000 + 142_000 + 88_500 + 18_500);
  });

  it("détecte et parse correctement un relevé SWIFT MT940", () => {
    const res = analyserReleveBancaire(EXEMPLES_RELEVES.MT940);
    expect(res.formatDetecte).toBe("MT940_SWIFT");
    expect(res.devise).toBe("XOF");
    expect(res.lignesUniques.length).toBe(3);
    expect(res.totalCredits).toBe(2_750_000);
    expect(res.totalDebits).toBe(485_000 + 750_000);
  });
});
