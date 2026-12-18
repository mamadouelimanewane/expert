import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PARCOURS, NOMBRE_LECONS, corriger, quizPublic, leconParId } from "@/lib/academie/contenu";
import { bilan } from "@/lib/academie/progression";

describe("Académie Cabinet 360", () => {
  it("a des identifiants uniques et des quiz bien formés", () => {
    const ids = PARCOURS.flatMap((p) => p.lecons.map((l) => l.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(PARCOURS.map((p) => p.id)).size).toBe(PARCOURS.length);
    expect(NOMBRE_LECONS).toBe(ids.length);
    for (const p of PARCOURS) {
      expect(p.quiz.length).toBeGreaterThanOrEqual(5);
      for (const q of p.quiz) { expect(q.bonne).toBeGreaterThanOrEqual(0); expect(q.bonne).toBeLessThan(q.options.length); }
    }
  });
  it("chaque exercice pointe vers un écran qui existe", () => {
    const absents = PARCOURS.flatMap((p) => p.lecons.map((l) => l.exercice.lien)).filter((lien) => !existsSync(join(process.cwd(), "src/app", lien, "page.tsx")));
    expect(absents).toEqual([]);
  });
  it("corrige sans transmettre les réponses au navigateur", () => {
    const p = PARCOURS[0];
    expect(JSON.stringify(quizPublic(p))).not.toContain("bonne");
    expect(corriger(p, p.quiz.map((q) => q.bonne))).toMatchObject({ score: 100, reussi: true });
    expect(corriger(p, p.quiz.map(() => -1)).reussi).toBe(false);
    expect(leconParId("pp-2")?.parcours.id).toBe("premiers-pas");
  });
  it("délivre le certificat quand tous les parcours sont validés", () => {
    const tout = Object.fromEntries(PARCOURS.map((p) => [p.id, 100]));
    expect(bilan({ leconsTerminees: [], meilleursScores: tout }).certifie).toBe(true);
    expect(bilan({ leconsTerminees: [], meilleursScores: { ...tout, [PARCOURS[0].id]: 60 } }).certifie).toBe(false);
  });
});
