import { describe, expect, it } from "vitest";
import { apercu, basculerReaction, cleDirect, extraireMentions, nomDirect, peutVoirCanal, validerContenu, validerNomCanal } from "@/lib/messagerie/regles";

describe("messagerie — visibilité", () => {
  it("public et client pour tous, privé et direct pour les membres", () => {
    expect(peutVoirCanal({ type: "EQUIPE", prive: false, membresIds: [] }, "u1")).toBe(true);
    expect(peutVoirCanal({ type: "CLIENT", prive: false, membresIds: [] }, "u1")).toBe(true);
    expect(peutVoirCanal({ type: "EQUIPE", prive: true, membresIds: ["u2"] }, "u1")).toBe(false);
    expect(peutVoirCanal({ type: "DIRECT", prive: true, membresIds: ["u1", "u2"] }, "u1")).toBe(true);
    expect(peutVoirCanal({ type: "DIRECT", prive: true, membresIds: ["u2", "u3"] }, "u1")).toBe(false);
  });
});

describe("messagerie — contenus", () => {
  it("valide messages et noms de canaux", () => {
    expect(validerContenu("  bonjour \r\n ")).toEqual({ ok: true, contenu: "bonjour" });
    expect(validerContenu("   ").ok).toBe(false);
    expect(validerContenu("x".repeat(9000)).ok).toBe(false);
    expect(validerNomCanal("#Clôture 2026")).toEqual({ ok: true, nom: "clôture-2026" });
    expect(validerNomCanal("a").ok).toBe(false);
    expect(validerNomCanal("fisc@l").ok).toBe(false);
  });

  it("repère les mentions par nom complet, par prénom sans ambiguïté, et @tous", () => {
    const membres = [{ id: "a", nom: "Aïssatou Ndiaye" }, { id: "b", nom: "Moussa Diop" }, { id: "c", nom: "Moussa Fall" }];
    expect(extraireMentions("@aissatou peux-tu voir ?", membres)).toEqual({ ids: ["a"], tous: false });
    expect(extraireMentions("@Moussa tu as vu ?", membres).ids).toEqual([]);
    expect(extraireMentions("cc @Moussa Fall et @tous", membres)).toEqual({ ids: ["c"], tous: true });
    expect(extraireMentions("écris à moussa@cabinet.sn", membres).ids).toEqual([]);
  });

  it("aperçu, nom direct, réactions, clé de conversation directe", () => {
    expect(apercu("a\n\nb", "Awa")).toBe("Awa : a b");
    expect(apercu("x".repeat(200), "Awa").length).toBeLessThan(100);
    expect(nomDirect([{ id: "1", nom: "Moi" }, { id: "2", nom: "Fatou" }], "1")).toBe("Fatou");
    expect(basculerReaction({ "👍": ["u1"] }, "👍", "u1")).toEqual({});
    expect(basculerReaction(null, "✅", "u1")).toEqual({ "✅": ["u1"] });
    expect(cleDirect(["b", "a", "b"])).toBe("a:b");
  });
});
