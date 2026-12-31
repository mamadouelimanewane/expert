import { describe, expect, it } from "vitest";
import { corpsSynchronise } from "@/lib/hors-ligne/file-attente";

describe("file hors ligne", () => {
  it("n'envoie jamais une écriture validée automatiquement", () => {
    expect(corpsSynchronise({ libelle: "x", valider: true })).toEqual({ libelle: "x", valider: false });
  });
});
