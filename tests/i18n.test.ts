import { describe, expect, it } from "vitest";
import { langueDuCookie, traduire } from "@/lib/i18n/langues";
import { libelleAffiche, LIBELLES_ETATS } from "@/lib/i18n/etats-financiers";
import { ALL_LINES } from "@/lib/ohada/plan";
import { TOUS_ECRANS_UNIVERS } from "@/lib/navigation/univers";
import { EN_NAVIGATION } from "@/lib/i18n/en-navigation";

describe("langues", () => {
  it("traduit avec repli sur le français", () => {
    expect(traduire("Bilan", "en")).toBe("Balance sheet");
    expect(traduire("Libellé inconnu", "en")).toBe("Libellé inconnu");
    expect(traduire("Bilan", "fr")).toBe("Bilan");
    expect(traduire("Paie", "pt")).toBe("Salários");
    expect(langueDuCookie("a=1; c360-langue=es")).toBe("es");
    expect(langueDuCookie("c360-langue=xx")).toBe("fr");
  });
  it("chaque ligne des états SYSCOHADA a sa traduction", () => {
    const manquantes = ALL_LINES.map((l) => (l as { code: string }).code).filter((c) => !LIBELLES_ETATS[c]);
    expect(manquantes).toEqual([]);
    expect(libelleAffiche("XI", "RÉSULTAT NET DE L'EXERCICE", "en", true)).toBe("RÉSULTAT NET DE L'EXERCICE / NET PROFIT FOR THE YEAR");
  });
  it("chaque écran de la navigation a son titre anglais", () => {
    const manquants = TOUS_ECRANS_UNIVERS.map((e) => e.label).filter((t) => !EN_NAVIGATION[t]);
    expect(manquants).toEqual([]);
  });
});
