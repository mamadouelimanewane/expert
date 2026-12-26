import { describe, expect, it } from "vitest";
import { ECRANS_HORS_UNIVERS, PARCOURS, TOUS_ECRANS_UNIVERS, UNIVERS, chercherEcrans, universDuChemin } from "@/lib/navigation/univers";
import { TOUS_LES_ECRANS } from "@/lib/navigation/routes";

const existants = new Set(TOUS_LES_ECRANS.map((x) => x.href).filter((h) => !h.includes("[")));

describe("univers métier", () => {
  it("range chaque écran exactement une fois, ou l'exclut volontairement", () => {
    const vus = new Map<string, number>();
    for (const x of TOUS_ECRANS_UNIVERS) vus.set(x.href, (vus.get(x.href) ?? 0) + 1);
    expect([...vus].filter(([, n]) => n > 1).map(([h]) => h)).toEqual([]);
    expect([...vus.keys()].filter((h) => ECRANS_HORS_UNIVERS.has(h))).toEqual([]);
    expect([...existants].filter((h) => !vus.has(h) && !ECRANS_HORS_UNIVERS.has(h))).toEqual([]);
  });
  it("ne pointe que vers des écrans existants", () => {
    const liens = [...TOUS_ECRANS_UNIVERS.map((x) => x.href), ...UNIVERS.flatMap((u) => u.essentiels), ...PARCOURS.flatMap((p) => p.etapes.map((x) => x.href))];
    expect(liens.filter((h) => !existants.has(h))).toEqual([]);
  });
  it("les essentiels appartiennent à leur univers et chaque parcours à un univers connu", () => {
    for (const u of UNIVERS) for (const h of u.essentiels) expect(TOUS_ECRANS_UNIVERS.find((x) => x.href === h)?.univers, h).toBe(u.id);
    for (const p of PARCOURS) expect(UNIVERS.some((u) => u.id === p.univers)).toBe(true);
  });
  it("retrouve l'univers d'un écran et cherche sans accents", () => {
    expect(universDuChemin("/comptabilite/journal")?.id).toBe("tenue");
    expect(universDuChemin("/clients/abc123")?.id).toBe("clients");
    expect(chercherEcrans("tresorerie").length).toBeGreaterThan(2);
    expect(chercherEcrans("tva").some((x) => x.href === "/fiscalite/cadrage-tva")).toBe(true);
  });
});
