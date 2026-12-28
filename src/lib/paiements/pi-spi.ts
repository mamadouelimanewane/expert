// ─────────────────────────────────────────────────────────────────────────────
// PI-SPI — Plateforme interopérable du système de paiement instantané (BCEAO).
//
// Les entreprises n'accèdent pas directement à PI-SPI : elles passent par un
// établissement participant agréé « API Business » (banque, établissement de
// monnaie électronique ou de paiement). Chaque partenaire a sa propre interface.
//
// Ce module fixe ce dont Cabinet 360 a besoin (demander un paiement, en suivre
// l'état) et l'état de préparation du cabinet. Aucun adaptateur de partenaire
// n'est encore branché : tant que ce n'est pas le cas, rien n'est envoyé et
// l'application le dit clairement.
// ─────────────────────────────────────────────────────────────────────────────

export type DemandePaiement = {
  reference: string;     // ex. numéro de facture d'honoraires
  montant: number;       // en francs CFA, entier
  libelle: string;
  payeur?: { nom: string; telephone?: string | null; alias?: string | null } | null;
  echeance?: string | null; // AAAA-MM-JJ
};

export type EtatPaiement = { statut: "NON_BRANCHE" | "EN_ATTENTE" | "PAYE" | "REJETE" | "EXPIRE"; reference: string; message?: string | null; idPartenaire?: string | null; at: string };

export interface AdaptateurPiSpi {
  nom: string;
  demanderPaiement(d: DemandePaiement): Promise<EtatPaiement>;
  etatPaiement(idPartenaire: string, reference: string): Promise<EtatPaiement>;
}

/** Adaptateurs disponibles, indexés par partenaire. Vide tant qu'aucun contrat n'est signé. */
export const ADAPTATEURS: Record<string, (config: { url: string; cle: string; alias?: string | null }) => AdaptateurPiSpi> = {};

export function verifierDemande(d: DemandePaiement): string[] {
  const e: string[] = [];
  if (!d.reference?.trim()) e.push("Référence requise.");
  if (!Number.isInteger(d.montant) || d.montant <= 0) e.push("Montant entier positif requis (francs CFA).");
  if (!d.libelle?.trim()) e.push("Libellé requis.");
  if (d.libelle && d.libelle.length > 140) e.push("Libellé trop long (140 caractères au plus).");
  if (d.echeance && !/^\d{4}-\d{2}-\d{2}$/.test(d.echeance)) e.push("Échéance au format AAAA-MM-JJ.");
  return e;
}

export type EtatPreparation = { etape: "AUCUN_PARTENAIRE" | "PARTENAIRE_SANS_ADAPTATEUR" | "PRET"; message: string };

export function etatPreparation(config: { partenaire?: string | null; url?: string | null; cleChiffree?: string | null } | null | undefined): EtatPreparation {
  if (!config?.partenaire) return { etape: "AUCUN_PARTENAIRE", message: "Aucun établissement agréé « API Business » n'est renseigné. Les encaissements restent manuels (virement, mobile money)." };
  if (!ADAPTATEURS[config.partenaire]) return { etape: "PARTENAIRE_SANS_ADAPTATEUR", message: `Partenaire « ${config.partenaire} » enregistré. Son interface sera branchée dès réception de sa documentation technique ; aucun paiement n'est envoyé d'ici là.` };
  if (!config.url || !config.cleChiffree) return { etape: "PARTENAIRE_SANS_ADAPTATEUR", message: "Adresse ou clé du partenaire manquante." };
  return { etape: "PRET", message: "Demandes de paiement instantané actives." };
}

/** Point d'entrée unique : n'envoie rien si aucun adaptateur n'est branché. */
export async function demanderPaiement(adaptateur: AdaptateurPiSpi | null, d: DemandePaiement): Promise<EtatPaiement> {
  const at = new Date().toISOString();
  const erreurs = verifierDemande(d);
  if (erreurs.length) return { statut: "REJETE", reference: d.reference, message: erreurs.join(" "), at };
  if (!adaptateur) return { statut: "NON_BRANCHE", reference: d.reference, message: "PI-SPI non branché : aucune demande envoyée.", at };
  return adaptateur.demanderPaiement(d);
}
