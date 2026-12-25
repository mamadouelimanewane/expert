import { describe, it, expect } from "vitest";
import { confirmationAbonnement, etatEcheance, limitesCabinet, montantAbonnement, nouvelleFin, offreDePlan, paiementIdDepuisReference, referenceAbonnement } from "@/lib/saas/abonnement";

describe("Offres Gratuit, Pro, Gold", () => {
  it("formules en base et montants", () => {
    expect([offreDePlan("STARTER"), offreDePlan("PRO"), offreDePlan("PREMIUM"), offreDePlan("ENTERPRISE")]).toEqual(["GRATUIT", "PRO", "GOLD", "GOLD"]);
    expect(montantAbonnement("PRO", "MENSUEL", 3).montant).toBe(30000);
    expect(montantAbonnement("GOLD", "ANNUEL", 2)).toEqual({ montant: 1_000_000, mois: 12, mensuel: 50000 });
  });
  it("limites : Gratuit plafonné, sauf cabinet de l'Ordre ; l'essai donne Pro", () => {
    const base = { plan: "STARTER", statut: "ACTIVE", maxCollaborateurs: 2 };
    expect(limitesCabinet(base)).toMatchObject({ offre: "GRATUIT", utilisateurs: 1, dossiers: 3 });
    expect(limitesCabinet({ ...base, ordreVerifie: true }).dossiers).toBe(100000);
    expect(limitesCabinet({ ...base, statut: "TRIAL", trialExpiresAt: new Date(Date.now() + 86400000) }).offre).toBe("PRO");
    expect(limitesCabinet({ plan: "PRO", statut: "ACTIVE", maxCollaborateurs: 4, abonnementFin: new Date(Date.now() + 86400000) }).utilisateurs).toBe(4);
    expect(limitesCabinet({ plan: "PREMIUM", statut: "ACTIVE", maxCollaborateurs: 2 }).utilisateurs).toBe(100000);
  });
  it("prolonge la période et gère l'échéance", () => {
    const now = new Date("2027-01-15T00:00:00Z");
    expect(nouvelleFin(new Date("2027-02-01T00:00:00Z"), 1, now).toISOString().slice(0, 10)).toBe("2027-03-01");
    expect(nouvelleFin(new Date("2026-12-01T00:00:00Z"), 12, now).toISOString().slice(0, 10)).toBe("2028-01-15");
    expect(etatEcheance({ plan: "PRO", abonnementFin: new Date("2027-01-10") }, now)).toBe("GRACE");
    expect(etatEcheance({ plan: "PRO", abonnementFin: new Date("2027-01-01") }, now)).toBe("ECHU");
    expect(etatEcheance({ plan: "PRO", abonnementFin: null }, now)).toBe("AUCUNE");
  });
  it("référence et confirmation Versus", () => {
    const ref = referenceAbonnement("0123456789abcdef01234567", 1);
    expect(paiementIdDepuisReference(ref)).toBe("0123456789abcdef01234567");
    expect(paiementIdDepuisReference("c360-0123456789abcdef01234567-1")).toBeNull();
    expect(confirmationAbonnement({ data: { status: "COMPLETED", external_reference: ref, currency: "XOF", amount: "30000" } }, { referenceExterne: ref, montant: 30000 })).toEqual({ ok: true, montant: 30000 });
    expect(confirmationAbonnement({ status: "PENDING" }, { referenceExterne: ref, montant: 30000 })).toMatchObject({ ok: false, definitif: false });
    expect(confirmationAbonnement({ status: "COMPLETED", external_reference: ref, amount: 100 }, { referenceExterne: ref, montant: 30000 })).toMatchObject({ ok: false, definitif: true });
  });
});

import { moduleProDe, accesPro } from "@/lib/saas/abonnement";
import { messageAbonnement } from "@/lib/saas/notifications";

describe("Verrou Pro et e-mails", () => {
  it("modules réservés à Pro", () => {
    expect(moduleProDe("/api/compta/tft")).toBe("/api/compta/tft");
    expect(moduleProDe("/api/compta/groupes/abc")).toBe("/api/compta/groupes");
    expect(moduleProDe("/api/compta/revision-dossier")).toBe("/api/compta/revision");
    expect(moduleProDe("/api/compta/ecritures")).toBeNull();
    expect(moduleProDe("/api/compta/ebnl")).toBeNull();
    expect(accesPro({ plan: "STARTER", statut: "ACTIVE", maxCollaborateurs: 1 })).toBe(false);
    expect(accesPro({ plan: "STARTER", statut: "TRIAL", trialExpiresAt: new Date(Date.now() + 86400000), maxCollaborateurs: 1 })).toBe(true);
    expect(accesPro({ plan: "PREMIUM", statut: "ACTIVE", maxCollaborateurs: 3 })).toBe(true);
  });
  it("messages d'abonnement", () => {
    const m = messageAbonnement({ type: "PAYE", offre: "PRO", montant: 30000, fin: new Date("2027-03-01"), numeroRecu: "R-2027-0001", paiementId: "x" }, "Cabinet Test", "https://exemple.sn");
    expect(m.sujet).toContain("Pro");
    expect(m.texte).toContain("R-2027-0001");
    expect(messageAbonnement({ type: "ECHEANCE", offre: "PREMIUM", fin: new Date("2027-03-01"), jours: 0 }, "C", "https://e").sujet).toContain("aujourd'hui");
  });
});
