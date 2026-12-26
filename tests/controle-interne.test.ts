import { describe, expect, it } from "vitest";
import { CYCLES_CI, evaluerCycle, lettreRecommandations } from "@/lib/compta/controle-interne";

describe("contrôle interne", () => {
  const ventes = CYCLES_CI.find((c) => c.code === "VENTES")!;
  it("chaque question a un identifiant unique, un risque, une diligence et une recommandation", () => {
    const ids = CYCLES_CI.flatMap((c) => c.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(CYCLES_CI.every((c) => c.questions.every((q) => q.risque && q.diligence && q.recommandation))).toBe(true);
  });
  it("évalue le niveau de risque d'un cycle", () => {
    expect(evaluerCycle(ventes, {}).niveau).toBe("NON_EVALUE");
    expect(evaluerCycle(ventes, { V1: { reponse: "OUI" }, V2: { reponse: "OUI" } }).niveau).toBe("FAIBLE");
    expect(evaluerCycle(ventes, { V1: { reponse: "NON" }, V2: { reponse: "OUI" }, V3: { reponse: "OUI" } }).niveau).toBe("MODERE");
    expect(evaluerCycle(ventes, { V1: { reponse: "NON" }, V2: { reponse: "NON" } }).niveau).toBe("ELEVE");
    expect(evaluerCycle(ventes, { V1: { reponse: "NA" } }).niveau).toBe("NON_EVALUE");
  });
  it("construit la lettre de recommandations à partir des faiblesses", () => {
    const l = lettreRecommandations([evaluerCycle(ventes, { V4: { reponse: "NON", commentaire: "le commercial émet ses avoirs" } })], "Témoin SA", 2026);
    expect(l.points).toHaveLength(1);
    expect(l.texte).toContain("le commercial émet ses avoirs");
    expect(l.texte).toContain("Recommandation : Réserver l'émission des avoirs");
    expect(lettreRecommandations([evaluerCycle(ventes, {})], "x", 2026).texte).toBe("");
  });
});
