import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { CLIENTS, EQUIPE, ecrituresClient, hasard } from "@/lib/demo/jeu-demo";
import { filtrerPresentation, ECRANS_PRESENTATION } from "@/lib/presentation";
import { nettoyer, nomFichierExport } from "@/lib/export-cabinet";
import { estApiPubliqueCompte, estPagePubliqueCompte, PAGES_PUBLIQUES_COMPTE } from "@/lib/pages-publiques";
import { isTenantPublicPath } from "@/lib/tenant-security";

describe("Cabinet de démonstration", () => {
  it("produit des écritures déterministes, positives et en comptes OHADA", () => {
    const a = ecrituresClient(CLIENTS[0], 2026, hasard());
    const b = ecrituresClient(CLIENTS[0], 2026, hasard());
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(100);
    for (const l of a) {
      expect(l.montant).toBeGreaterThan(0);
      expect(l.debit[0]).toMatch(/^\d{3,4}$/);
      expect(l.credit[0]).toMatch(/^\d{3,4}$/);
      expect(l.date).toMatch(/^2026-(0[1-9]|1[0-2])-\d{2}$/);
    }
  });
  it("équilibre la TVA collectée sur les ventes (18 %)", () => {
    const l = ecrituresClient(CLIENTS[1], 2026, hasard());
    const ventes = l.filter((x) => x.credit[0].startsWith("70") && x.debit[0] === "411").reduce((s, x) => s + x.montant, 0);
    const tva = l.filter((x) => x.credit[0] === "4431").reduce((s, x) => s + x.montant, 0);
    expect(tva / ventes).toBeCloseTo(0.18, 2);
  });
  it("décrit une équipe et 15 clients fictifs", () => {
    expect(EQUIPE.filter((p) => p.role === "ADMIN")).toHaveLength(1);
    expect(CLIENTS).toHaveLength(15);
    expect(CLIENTS.some((c) => c.audit) && CLIENTS.some((c) => c.salaries > 0)).toBe(true);
  });
});

describe("Mode présentation", () => {
  it("garde les écrans du scénario et leurs en-têtes seulement", () => {
    const r = filtrerPresentation([{ header: "A" }, { href: "/dashboard" }, { href: "/ailleurs" }, { header: "B" }, { href: "/autre" }, { header: "C" }, { href: "/audit/circularisation" }]);
    expect(r).toEqual([{ header: "A" }, { href: "/dashboard" }, { header: "C" }, { href: "/audit/circularisation" }]);
  });
  it("ne pointe que vers des écrans qui existent", () => {
    expect(ECRANS_PRESENTATION.filter((h) => !existsSync(join(process.cwd(), "src/app", h, "page.tsx")))).toEqual([]);
  });
});

describe("Export complet et pages publiques", () => {
  it("n'exporte jamais les secrets", () => {
    const r = nettoyer({ email: "a@b.sn", password: "x", totpSecret: "y", totpCodesSecours: ["z"], portalToken: "t", keyHash: "h", nom: "A" });
    expect(r).toEqual({ email: "a@b.sn", nom: "A" });
    expect(nomFichierExport("demo-teranga", new Date("2026-12-19T10:00:00Z"))).toBe("cabinet360-export-demo-teranga-2026-12-19.json");
  });
  it("ouvre sans session les pages de compte et légales, et elles existent", () => {
    for (const p of PAGES_PUBLIQUES_COMPTE) {
      expect(estPagePubliqueCompte(p)).toBe(true);
      expect(isTenantPublicPath(p)).toBe(true);
    }
    expect(estPagePubliqueCompte("/definir-mot-de-passe/abc")).toBe(true);
    expect(estApiPubliqueCompte("/api/compte/oubli")).toBe(true);
    expect(estApiPubliqueCompte("/api/compte/autre")).toBe(false);
    for (const p of ["/mot-de-passe-oublie", "/conditions", "/mentions-legales", "/confidentialite", "/accord-traitement", "/definir-mot-de-passe/[token]"]) {
      expect(existsSync(join(process.cwd(), "src/app", p, "page.tsx"))).toBe(true);
    }
  });
});
