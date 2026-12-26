// Abonnements Cabinet 360 : offres Gratuit, Pro et Gold, montants, limites et références de paiement Versus.
// Règles pures (sans base ni réseau), testées dans tests/saas-abonnement.test.ts.
import { LIMITES_GRATUIT, PRIX_GOLD, PRIX_PRO, prixAnnuel } from "@/lib/commercial/offres";
import { champ, statutVersus } from "@/lib/paiements/versus-protocole";

export type Offre = "GRATUIT" | "PRO" | "GOLD";
export type Periodicite = "MENSUEL" | "ANNUEL";
/** Formule enregistrée en base pour chaque offre (STARTER, PRO, PREMIUM ; ENTERPRISE = sur devis, droits de Gold). */
export const PLAN_DE_OFFRE: Record<Offre, "STARTER" | "PRO" | "PREMIUM"> = { GRATUIT: "STARTER", PRO: "PRO", GOLD: "PREMIUM" };
export const LIBELLE_OFFRE: Record<Offre, string> = { GRATUIT: "Gratuit", PRO: "Pro", GOLD: "Gold" };
export const ILLIMITE = 100_000;

export function offreDePlan(plan: string | null | undefined): Offre {
  return plan === "PREMIUM" || plan === "ENTERPRISE" ? "GOLD" : plan === "PRO" ? "PRO" : "GRATUIT";
}

export function montantAbonnement(offre: Exclude<Offre, "GRATUIT">, periodicite: Periodicite, utilisateurs: number) {
  const mensuel = offre === "GOLD" ? PRIX_GOLD : PRIX_PRO;
  const n = Math.max(1, Math.floor(utilisateurs));
  return { montant: (periodicite === "ANNUEL" ? prixAnnuel(mensuel) : mensuel) * n, mois: periodicite === "ANNUEL" ? 12 : 1, mensuel };
}

/** Nouvelle date de fin : prolonge l'abonnement en cours, ou part d'aujourd'hui s'il est échu. */
export function nouvelleFin(finActuelle: Date | null | undefined, mois: number, maintenant = new Date()) {
  const depart = finActuelle && finActuelle.getTime() > maintenant.getTime() ? new Date(finActuelle) : new Date(maintenant);
  const d = new Date(depart);
  d.setUTCMonth(d.getUTCMonth() + mois);
  return d;
}

/** Limites effectives d'un cabinet selon son offre ; l'essai en cours donne les droits de Pro. */
export function limitesCabinet(c: { plan: string; statut: string; trialExpiresAt?: Date | null; ordreVerifie?: boolean; maxCollaborateurs: number; abonnementFin?: Date | null }, maintenant = new Date()) {
  const offre = offreDePlan(c.plan);
  const essai = c.statut === "TRIAL" && !!c.trialExpiresAt && c.trialExpiresAt.getTime() > maintenant.getTime();
  if (offre === "GRATUIT" && !essai) return { offre, essai: false, utilisateurs: c.ordreVerifie ? Math.max(LIMITES_GRATUIT.utilisateurs, 2) : LIMITES_GRATUIT.utilisateurs, dossiers: c.ordreVerifie ? ILLIMITE : LIMITES_GRATUIT.dossiers };
  // Offre payante sans date de fin : attribuée à la main par un opérateur (ou cabinet antérieur aux abonnements en ligne), sans plafond d'utilisateurs.
  const sansEcheance = !essai && !c.abonnementFin;
  return { offre: essai && offre === "GRATUIT" ? ("PRO" as Offre) : offre, essai, utilisateurs: essai ? Math.max(c.maxCollaborateurs, 5) : sansEcheance ? ILLIMITE : Math.max(1, c.maxCollaborateurs), dossiers: ILLIMITE };
}

const PREFIXE = "c360s";
export const referenceAbonnement = (paiementId: string, maintenant = Date.now()) => `${PREFIXE}-${paiementId}-${maintenant.toString(36)}`;
export function paiementIdDepuisReference(ref: unknown): string | null {
  if (typeof ref !== "string") return null;
  const m = ref.match(/^c360s-([a-f0-9]{24})-[a-z0-9]+$/i);
  return m ? m[1].toLowerCase() : null;
}

/** La confirmation obtenue de Versus active-t-elle l'abonnement ? Même exigence que pour les factures. */
export function confirmationAbonnement(confirmation: unknown, attendu: { referenceExterne: string; montant: number; exigerReference?: boolean }): { ok: true; montant: number } | { ok: false; raison: string; definitif: boolean } {
  const statut = statutVersus(champ(confirmation, "status", "transaction_status", "state"));
  if (statut === "PENDING" || statut === "INCONNU") return { ok: false, raison: `paiement ${statut === "PENDING" ? "en cours" : "au statut inconnu"}`, definitif: false };
  if (statut !== "COMPLETED") return { ok: false, raison: `paiement ${statut}`, definitif: true };
  const ref = champ(confirmation, "external_reference", "externalReference");
  if (typeof ref === "string" && ref !== attendu.referenceExterne) return { ok: false, raison: "référence différente", definitif: true };
  // Référence de paiement venue d'une notification (et non de notre demande) : la confirmation doit porter notre référence.
  if (attendu.exigerReference && ref !== attendu.referenceExterne) return { ok: false, raison: "confirmation sans notre référence", definitif: false };
  const devise = String(champ(confirmation, "currency") ?? "XOF").toUpperCase();
  if (devise !== "XOF") return { ok: false, raison: `devise ${devise}`, definitif: true };
  const brut = champ(confirmation, "amount", "paid_amount");
  const m = typeof brut === "number" ? brut : Number(String(brut ?? "").replace(/[\s ]/g, "").replace(",", "."));
  if (!Number.isFinite(m)) return { ok: false, raison: "montant absent", definitif: false };
  if (m + 1 < attendu.montant) return { ok: false, raison: `montant ${m} inférieur à ${attendu.montant}`, definitif: true };
  return { ok: true, montant: m };
}

/** Échéance : 7 jours de grâce après la fin payée, puis retour à l'offre Gratuit (données conservées). */
export const JOURS_GRACE = 7;
export function etatEcheance(c: { plan: string; abonnementFin?: Date | null }, maintenant = new Date()): "AUCUNE" | "ACTIF" | "GRACE" | "ECHU" {
  if (offreDePlan(c.plan) === "GRATUIT" || !c.abonnementFin) return "AUCUNE";
  const t = c.abonnementFin.getTime(), now = maintenant.getTime();
  if (t >= now) return "ACTIF";
  return now - t <= JOURS_GRACE * 86_400_000 ? "GRACE" : "ECHU";
}

/** Modules réservés à Pro (et Gold) : préfixes d'API. L'offre Gratuit garde le journal, la saisie, les états de base, le SMT et le SYCEBNL. */
export const MODULES_PRO = [
  "/api/compta/tft", "/api/compta/passage-fiscal", "/api/compta/cut-off", "/api/compta/tva-detail", "/api/compta/derogatoires", "/api/compta/rapprochement-paie",
  "/api/compta/anomalies", "/api/compta/budget-tresorerie", "/api/compta/circularisation", "/api/compta/groupes", "/api/compta/liasse", "/api/compta/situation",
  "/api/compta/emprunts", "/api/compta/subventions", "/api/compta/provisions-sociales", "/api/compta/archives", "/api/compta/revision", "/api/compta/consolidation",
  "/api/compta/calendrier", "/api/compta/analytique", "/api/compta/budgets", "/api/compta/immobilisations", "/api/compta/droits", "/api/compta/gie", "/api/compta/financements",
  "/api/compta/annexe", "/api/compta/risques", "/api/compta/balance-agee", "/api/compta/seuil", "/api/compta/synthese-revision", "/api/compta/contrats", "/api/compta/controle-interne",
  "/api/conseil/projets", "/api/conseil/credits",
] as const;
export const moduleProDe = (chemin: string) => MODULES_PRO.find((m) => chemin === m || chemin.startsWith(`${m}/`) || chemin.startsWith(`${m}-`)) ?? null;
/** L'offre (essai compris) donne-t-elle accès aux modules Pro ? */
export const accesPro = (c: Parameters<typeof limitesCabinet>[0], maintenant = new Date()) => limitesCabinet(c, maintenant).offre !== "GRATUIT";


/**
 * Dépassement des limites de l'offre (par exemple après un retour à l'offre Gratuit) : les comptes et dossiers
 * existants restent ouverts et aucune donnée n'est perdue, mais aucun nouvel utilisateur ni dossier ne peut être
 * ajouté tant que le cabinet est au-delà de ses limites (contrôle refusLimite). Le cabinet est prévenu.
 */
export function depassementOffre(l: { utilisateurs: number; dossiers: number }, utilisation: { utilisateurs: number; dossiers: number }) {
  const u = Math.max(0, utilisation.utilisateurs - l.utilisateurs), d = Math.max(0, utilisation.dossiers - l.dossiers);
  return u || d ? { utilisateurs: u, dossiers: d } : null;
}
