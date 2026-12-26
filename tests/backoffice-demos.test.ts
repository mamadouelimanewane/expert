import { describe, it, expect } from "vitest";
import { indicateursPlateforme } from "@/lib/backoffice/indicateurs";
import { PROFILS_DEMO, SLUGS_DEMO, CLIENTS } from "@/lib/demo/jeu-demo";
import { limitesCabinet } from "@/lib/saas/abonnement";
import { prixAnnuel } from "@/lib/commercial/offres";

describe("Back-office", () => {
  it("revenu récurrent sur les abonnements actifs, démonstrations exclues", () => {
    const now = new Date("2027-01-15");
    const fin = new Date("2027-06-30");
    const i = indicateursPlateforme([
      { plan: "PRO", statut: "ACTIVE", maxCollaborateurs: 3, trialExpiresAt: null, abonnementFin: fin, periodicite: "MENSUEL", createdAt: new Date("2026-12-01") },
      { plan: "PREMIUM", statut: "ACTIVE", maxCollaborateurs: 2, trialExpiresAt: null, abonnementFin: fin, periodicite: "ANNUEL", createdAt: new Date("2026-06-01") },
      { plan: "STARTER", statut: "TRIAL", maxCollaborateurs: 1, trialExpiresAt: new Date("2027-01-20"), abonnementFin: null, periodicite: null, createdAt: new Date("2027-01-10") },
      { plan: "PREMIUM", statut: "ACTIVE", maxCollaborateurs: 10, trialExpiresAt: null, abonnementFin: fin, periodicite: "ANNUEL", createdAt: new Date("2027-01-01"), slug: "demo-teranga" },
    ], now, (s) => !!s && SLUGS_DEMO.has(s));
    // L'annuel compte au montant réellement payé ramené au mois (10 mois de prix pour 12).
    expect(i.mrr).toBe(3 * 10000 + Math.round((prixAnnuel(50000) / 12) * 2));
    expect(i.cabinets).toBe(3);
    expect(i.parOffre).toEqual({ GRATUIT: 1, PRO: 1, GOLD: 1 });
    expect(i.essaisQuiExpirent).toBe(1);
  });
});

describe("Démonstrations par offre", () => {
  it("la démo Gratuit respecte les limites de l'offre", () => {
    const g = PROFILS_DEMO.GRATUIT;
    expect(g.plan).toBe("STARTER");
    expect(g.equipe + 1).toBeLessThanOrEqual(limitesCabinet({ plan: g.plan, statut: "ACTIVE", maxCollaborateurs: 1 }).utilisateurs);
    expect(g.clients.length).toBeLessThanOrEqual(3);
    expect(PROFILS_DEMO.GOLD.slug).toBe("demo-teranga");
    expect(Object.values(PROFILS_DEMO).every((p) => p.clients.every((k) => CLIENTS[k]))).toBe(true);
    // Deux sociétés témoins par offre : un cabinet et une entreprise, chacune avec son propre slug.
    for (const o of ["GRATUIT", "PRO", "GOLD"]) expect(Object.values(PROFILS_DEMO).filter((p) => p.offre === o).map((p) => p.type).sort()).toEqual(["CABINET", "ENTREPRISE"]);
    expect(SLUGS_DEMO.size).toBe(6);
    expect(PROFILS_DEMO.GRATUIT_ENTREPRISE.clients.length).toBeLessThanOrEqual(3);
  });
});
