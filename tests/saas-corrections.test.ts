import { describe, expect, it } from "vitest";
import { isCabinetActif } from "@/lib/tenant";
import { confirmationAbonnement, depassementOffre, limitesCabinet } from "@/lib/saas/abonnement";
import { suppressionPossible, DELAI_SUPPRESSION_JOURS } from "@/lib/saas/cloture";
import { indicateursPlateforme } from "@/lib/backoffice/indicateurs";
import { PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";

const hier = new Date(Date.now() - 86_400_000);

describe("accès au cabinet selon son statut", () => {
  it("garde l'accès pendant la grâce et après l'essai ; seule la suspension coupe", () => {
    expect(isCabinetActif({ statut: "PAST_DUE", trialExpiresAt: null })).toBe(true);
    expect(isCabinetActif({ statut: "TRIAL", trialExpiresAt: hier })).toBe(true);
    expect(isCabinetActif({ statut: "ACTIVE", trialExpiresAt: null })).toBe(true);
    expect(isCabinetActif({ statut: "CANCELLED", trialExpiresAt: null })).toBe(false);
  });
  it("un essai expiré a les droits de l'offre Gratuit", () => {
    const l = limitesCabinet({ plan: "STARTER", statut: "TRIAL", trialExpiresAt: hier, maxCollaborateurs: 5 });
    expect(l).toMatchObject({ offre: "GRATUIT", essai: false, utilisateurs: 1, dossiers: 3 });
  });
});

describe("dépassement des limites", () => {
  it("signale l'excédent, rien sinon", () => {
    expect(depassementOffre({ utilisateurs: 1, dossiers: 3 }, { utilisateurs: 4, dossiers: 3 })).toEqual({ utilisateurs: 3, dossiers: 0 });
    expect(depassementOffre({ utilisateurs: 5, dossiers: 100000 }, { utilisateurs: 4, dossiers: 30 })).toBeNull();
  });
});

describe("confirmation Versus", () => {
  const base = { status: "COMPLETED", currency: "XOF", amount: 10000 };
  it("exige notre référence quand la référence Versus vient d'une notification", () => {
    expect(confirmationAbonnement(base, { referenceExterne: "c360s-x", montant: 10000 }).ok).toBe(true);
    expect(confirmationAbonnement(base, { referenceExterne: "c360s-x", montant: 10000, exigerReference: true }).ok).toBe(false);
    expect(confirmationAbonnement({ ...base, external_reference: "c360s-x" }, { referenceExterne: "c360s-x", montant: 10000, exigerReference: true }).ok).toBe(true);
  });
});

describe("clôture et suppression", () => {
  it("suppression seulement après clôture et délai", () => {
    expect(suppressionPossible({ statut: "ACTIVE", clotureLe: null }).possible).toBe(false);
    expect(suppressionPossible({ statut: "CANCELLED", clotureLe: hier }).possible).toBe(false);
    expect(suppressionPossible({ statut: "CANCELLED", clotureLe: new Date(Date.now() - (DELAI_SUPPRESSION_JOURS + 1) * 86_400_000) }).possible).toBe(true);
  });
});

describe("revenu mensuel récurrent", () => {
  it("compte l'annuel au montant réellement payé ramené au mois", () => {
    const fin = new Date(Date.now() + 100 * 86_400_000);
    const i = indicateursPlateforme([{ plan: "PRO", statut: "ACTIVE", maxCollaborateurs: 2, trialExpiresAt: null, abonnementFin: fin, periodicite: "ANNUEL", createdAt: new Date() }]);
    expect(i.mrr).toBe(Math.round((prixAnnuel(PRIX_PRO) / 12) * 2));
  });
});
