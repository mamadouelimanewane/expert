import { describe, expect, it } from "vitest";
import { controlerVisa, soldesCycle } from "@/lib/compta/dossier-revision";

describe("dossier de révision électronique", () => {
  it("soldes du cycle N contre N-1", () => {
    const s = soldesCycle([{ compte: "521100", debit: 1500, credit: 0 }, { compte: "411100", debit: 99, credit: 0 }], [{ compte: "521200", debit: 1000, credit: 0 }], "TRESORERIE");
    expect(s).toEqual([{ compte: "521", intitule: "Banques locales", n: 1500, n1: 1000, variation: 500, pct: 50 }]);
  });
  it("visas : préparation, revue par un autre, validation par l'expert", () => {
    const f = { statut: "PREPARE" as const, prepareParId: "a", reviseParId: null };
    expect(controlerVisa(f, "REVU", { id: "a", role: "EXPERT" })).toMatch(/autre personne/);
    expect(controlerVisa(f, "REVU", { id: "b", role: "COLLABORATOR" })).toBeNull();
    expect(controlerVisa({ ...f, statut: "REVU" }, "VALIDE", { id: "b", role: "COLLABORATOR" })).toMatch(/expert/);
    expect(controlerVisa({ ...f, statut: "REVU" }, "VALIDE", { id: "c", role: "EXPERT" })).toBeNull();
    expect(controlerVisa({ ...f, statut: "VALIDE" }, "ROUVRIR", { id: "c", role: "EXPERT" })).toMatch(/administrateur/);
  });
});
