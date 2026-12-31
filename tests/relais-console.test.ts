import { describe, expect, it } from "vitest";
import { cleConsole, doitRelayer } from "@/lib/surveillance/console-serveur";

describe("relais des erreurs serveur", () => {
  it("compose un message à partir du libellé et de l'erreur", () => {
    expect(cleConsole(["Erreur GET x:", new Error("boom")]).message).toBe("Erreur GET x: boom");
  });
  it("limite les rafales d'une même erreur", () => {
    expect(doitRelayer("t-1", 0)).toBe(true);
    expect(doitRelayer("t-1", 60_000)).toBe(false);
    expect(doitRelayer("t-1", 6 * 60_000)).toBe(true);
  });
});
