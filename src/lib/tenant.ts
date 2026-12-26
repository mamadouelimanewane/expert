// ===========================================================
// Cabinet 360 SaaS — Couche Multi-Tenant & Abonnements
// src/lib/tenant.ts
//
// Types, règles d'abonnement et limites des espaces cabinet.
// ===========================================================


// ---------------------------------------------------------------------------
// 1. TYPES SAAS
// ---------------------------------------------------------------------------

export type SaasPlan = "STARTER" | "PRO" | "PREMIUM" | "ENTERPRISE";
export type SaasStatus = "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED";

export interface CabinetSubscription {
  cabinetId: string;         // identifiant MongoDB
  slug: string;              // ex: "cabinet-alpha-conseil"
  nom: string;               // nom humain
  plan: SaasPlan;
  statut: SaasStatus;
  trialExpiresAt: Date | null;
  maxDossiers: number;
  maxCollaborateurs: number;
  pays: string;
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// 2. VÉRIFICATION DU PLAN SAAS
//
// Vérifie si le cabinet a le droit d'accès :
//   - ACTIVE, TRIAL (même expiré : offre Gratuit), PAST_DUE (délai de grâce) : accès maintenu.
//   - CANCELLED (cabinet suspendu ou clôturé) : accès refusé.
// ---------------------------------------------------------------------------

export function isCabinetActif(sub: Pick<CabinetSubscription, "statut" | "trialExpiresAt">): boolean {
  // Seule la suspension (CANCELLED, décidée par un opérateur ou à la clôture du cabinet) coupe l'accès.
  // Essai expiré : le cabinet continue en offre Gratuit. Abonnement échu (PAST_DUE) : 7 jours de grâce avec
  // ses droits, puis retour à Gratuit ; les droits de l'offre sont appliqués par limitesCabinet.
  return sub.statut === "TRIAL" || sub.statut === "ACTIVE" || sub.statut === "PAST_DUE";
}

// Jours restants dans la période d'essai (-1 si abonnement actif, 0 si expiré)
export function joursEssaiRestants(sub: CabinetSubscription): number {
  if (sub.statut === "ACTIVE") return -1;
  if (!sub.trialExpiresAt) return 0;
  const diff = sub.trialExpiresAt.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

// ---------------------------------------------------------------------------
// 3. HELPER : construire un slug URL-safe à partir du nom du cabinet
// ---------------------------------------------------------------------------

export function slugifyCabinet(nom: string): string {
  return nom
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")  // supprimer les accents
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ---------------------------------------------------------------------------
// 4. LIMITES PAR PLAN
// ---------------------------------------------------------------------------

export const PLAN_LIMITS: Record<SaasPlan, { dossiers: number; collaborateurs: number }> = {
  STARTER:    { dossiers: 25,       collaborateurs: 2 },
  PRO:        { dossiers: 999_999,  collaborateurs: 8 },
  PREMIUM:    { dossiers: 999_999,  collaborateurs: 25 },
  ENTERPRISE: { dossiers: 999_999,  collaborateurs: 999_999 },
};

// ---------------------------------------------------------------------------
// 5. TARIFS EN FCFA (XOF)
// ---------------------------------------------------------------------------

export const TARIFS_FCFA: Record<SaasPlan, { mensuel: number; annuel: number }> = {
  // Par utilisateur ; « annuel » = prix mensuel équivalent en paiement annuel (2 mois offerts).
  STARTER:    { mensuel: 0, annuel: 0 },
  PRO:        { mensuel: 10_000, annuel: 8_333 },
  PREMIUM:    { mensuel: 50_000, annuel: 41_667 },
  ENTERPRISE: { mensuel: 50_000, annuel: 41_667 },
};
