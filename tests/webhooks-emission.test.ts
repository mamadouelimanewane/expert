import { describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import { EVENEMENTS_WEBHOOK, signerWebhook } from "@/lib/webhooks/emettre";

describe("webhooks sortants", () => {
  it("signe horodatage + corps en HMAC-SHA256", () => {
    const attendu = "sha256=" + createHmac("sha256", "s3cret").update("1700000000.{\"a\":1}").digest("hex");
    expect(signerWebhook("s3cret", "1700000000", "{\"a\":1}")).toBe(attendu);
  });
  it("liste fermée d'événements", () => {
    expect(EVENEMENTS_WEBHOOK).toContain("invoice.paid");
    expect(EVENEMENTS_WEBHOOK).toContain("document.received");
  });
});

import { normSecteur, trancheCA } from "@/lib/benchmark/serveur";
describe("référentiel anonyme", () => {
  it("ne garde qu'une tranche de chiffre d'affaires", () => {
    expect(trancheCA(30_000_000)).toBe("< 50 M");
    expect(trancheCA(300_000_000)).toBe("250 M – 1 Md");
  });
  it("normalise le secteur (casse, accents)", () => {
    expect(normSecteur("  Bâtiment ")).toBe("batiment");
  });
});

import { avancement, PACKS } from "@/lib/secteurs/packs";
describe("packs sectoriels", () => {
  it("identifiants uniques et aucun taux chiffré", () => {
    for (const p of PACKS) {
      const ids = p.points.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const pt of p.points) expect(pt.libelle).not.toMatch(/\d+\s?%/);
    }
  });
  it("compte l'avancement", () => {
    const p = PACKS[0];
    expect(avancement(p, { [p.points[0].id]: { reponse: "NON" } })).toEqual({ faits: 1, total: p.points.length, anomalies: 1 });
  });
});
