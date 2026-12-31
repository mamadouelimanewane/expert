import { describe, expect, it } from "vitest";
import { etapesMiseEnRoute } from "@/lib/cabinet/mise-en-route";

describe("mise en route du cabinet", () => {
  it("coche les étapes d'après les données", () => {
    const e = etapesMiseEnRoute({ profilComplet: true, utilisateurs: 1, clients: 2, balancesOuEcritures: 0, lettres: 0, portails: 0, factures: 0 });
    expect(e.filter((x) => x.fait).map((x) => x.cle)).toEqual(["profil", "client"]);
    expect(e).toHaveLength(8);
  });
});
