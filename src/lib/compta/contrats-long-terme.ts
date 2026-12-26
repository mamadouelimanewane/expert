// Contrats à long terme (BTP, ingénierie, prestations pluriannuelles) : chiffre d'affaires et marge à l'avancement,
// produits à recevoir ou constatés d'avance, provision pour perte à terminaison. Fonctions pures.
// Comptes par défaut à confirmer par le praticien selon le plan du dossier.
import type { Ligne } from "./journal";

const r2 = (n: number) => Math.round(n * 100) / 100;

export type Methode = "COUTS" | "TRAVAUX";
export type Suivi = { coutsTotauxEstimes: number; coutsEngagesCumul: number; avancementManuel?: number | null; factureCumul: number };
export type Contrat = { libelle: string; prixTotal: number; methode: Methode; compteProduit: string };

export const COMPTES_CONTRAT = { produitDefaut: "705000", factureAEtablir: "418100", produitAvance: "477000", provisionPerte: "198000", dotation: "691000", reprise: "791000" };

/** Pourcentage d'avancement (0 à 1) : coûts engagés / coûts totaux estimés, ou avancement physique saisi. */
export function avancement(c: Pick<Contrat, "methode">, s: Suivi) {
  if (c.methode === "TRAVAUX") return Math.min(1, Math.max(0, (s.avancementManuel ?? 0) / 100));
  return s.coutsTotauxEstimes > 0 ? Math.min(1, Math.max(0, s.coutsEngagesCumul / s.coutsTotauxEstimes)) : 0;
}

/**
 * Situation d'un contrat à la clôture : CA cumulé à l'avancement, CA de l'exercice, écart avec la facturation
 * (factures à établir ou produits constatés d'avance), marge prévue, provision pour perte à terminaison.
 */
export function situationContrat(c: Contrat, s: Suivi, anterieur: { caReconnuCumul: number } = { caReconnuCumul: 0 }) {
  const av = avancement(c, s);
  const caCumul = r2(c.prixTotal * av);
  const caExercice = r2(caCumul - anterieur.caReconnuCumul);
  const margePrevue = r2(c.prixTotal - s.coutsTotauxEstimes);
  const margeCumul = r2(caCumul - s.coutsEngagesCumul);
  const ecartFacturation = r2(caCumul - s.factureCumul); // > 0 : factures à établir ; < 0 : produits constatés d'avance
  const perteTerminaison = margePrevue < 0 ? r2(-margePrevue * (1 - av)) : 0; // part de la perte non encore constatée par l'avancement
  return { avancement: Math.round(av * 10000) / 100, caCumul, caExercice, margePrevue, margeCumul, ecartFacturation, perteTerminaison, alerte: margePrevue < 0 ? "Contrat déficitaire : la perte à terminaison est provisionnée en totalité dès qu'elle est probable." : null };
}

/** Écriture de régularisation du chiffre d'affaires à la clôture (à extourner à l'ouverture de l'exercice suivant). */
export function ecritureRegularisation(c: Contrat, ecart: number, comptes = COMPTES_CONTRAT): Ligne[] {
  const m = r2(Math.abs(ecart));
  if (m < 0.01) return [];
  const produit = c.compteProduit || comptes.produitDefaut;
  return ecart > 0
    ? [{ compte: comptes.factureAEtablir, libelle: `CA à l'avancement à facturer — ${c.libelle}`, debit: m, credit: 0 }, { compte: produit, libelle: `CA à l'avancement — ${c.libelle}`, debit: 0, credit: m }]
    : [{ compte: produit, libelle: `Facturation d'avance — ${c.libelle}`, debit: m, credit: 0 }, { compte: comptes.produitAvance, libelle: `Produits constatés d'avance — ${c.libelle}`, debit: 0, credit: m }];
}

/** Ajustement de la provision pour perte à terminaison : dotation ou reprise de l'écart avec la provision comptabilisée. */
export function ajustementProvisionPerte(libelle: string, cible: number, deja: number, comptes = COMPTES_CONTRAT): { lignes: Ligne[]; sens: "DOTATION" | "REPRISE" | "AUCUN"; montant: number } {
  const d = r2(cible - deja);
  if (Math.abs(d) < 0.01) return { lignes: [], sens: "AUCUN", montant: 0 };
  return d > 0
    ? { sens: "DOTATION", montant: d, lignes: [{ compte: comptes.dotation, libelle: `Provision perte à terminaison — ${libelle}`, debit: d, credit: 0 }, { compte: comptes.provisionPerte, libelle: `Provision perte à terminaison — ${libelle}`, debit: 0, credit: d }] }
    : { sens: "REPRISE", montant: -d, lignes: [{ compte: comptes.provisionPerte, libelle: `Reprise provision perte à terminaison — ${libelle}`, debit: -d, credit: 0 }, { compte: comptes.reprise, libelle: `Reprise provision perte à terminaison — ${libelle}`, debit: 0, credit: -d }] };
}
