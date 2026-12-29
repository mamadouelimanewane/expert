// Rapport de solvabilité du bureau d'information sur le crédit (BIC) de l'UMOA, joint au dossier de crédit.
//
// Le cabinet ne consulte pas le BIC à la place du client : il recueille son consentement écrit, le guide pour
// demander lui-même son rapport (gratuit une fois par an pour l'agent économique qui a consenti, selon la BCEAO),
// puis analyse le rapport reçu avant la banque et rapproche l'encours déclaré de la comptabilité.

export const BIC = {
  operateur: "Creditinfo West Africa (BIC de l'UMOA)",
  site: "https://uemoa.creditinfo.com",
  sources: [
    { libelle: "BCEAO — questions fréquentes sur les BIC (rapport gratuit une fois par an)", url: "https://www.bceao.int/index.php/fr/faq?page=15" },
    { libelle: "Creditinfo West Africa — BIC de l'UMOA", url: "https://uemoa.creditinfo.com" },
  ],
};

export type EtapeBic = "CONSENTEMENT" | "DEMANDE" | "RECU" | "ANALYSE";

export type RapportBic = {
  consentement?: { le: string; signataire: string; qualite?: string } | null;
  demandeeLe?: string | null;
  recuLe?: string | null;
  /// Pièce (document) du rapport reçu, déposée dans les documents du client
  documentId?: string | null;
  saisie?: {
    encoursDeclare: number;
    nombreEtablissements: number;
    incidentsPaiement: number;
    retards90Jours: number;
    contentieux: boolean;
    erreursConstatees?: string;
  } | null;
  dettesFinancieresCompta?: number | null;
  analyse?: AnalyseBic | null;
};

export type AnalyseBic = {
  niveau: "FAVORABLE" | "A_EXPLIQUER" | "DEFAVORABLE";
  points: { gravite: "INFO" | "ATTENTION" | "BLOQUANT"; texte: string }[];
  ecartEncours: number | null;
};

const fcfa = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;

/** Analyse le rapport saisi et le rapproche des dettes financières comptabilisées (comptes 16 et 17, découverts 56). */
export function analyserRapportBic(saisie: NonNullable<RapportBic["saisie"]>, dettesCompta?: number | null): AnalyseBic {
  const points: AnalyseBic["points"] = [];
  if (saisie.contentieux) points.push({ gravite: "BLOQUANT", texte: "Un engagement est déclaré en contentieux : à régler ou à expliquer par écrit avant tout dépôt." });
  if (saisie.retards90Jours > 0) points.push({ gravite: "BLOQUANT", texte: `${saisie.retards90Jours} engagement(s) en retard de plus de 90 jours : la banque y verra une créance en souffrance.` });
  if (saisie.incidentsPaiement > 0) points.push({ gravite: "ATTENTION", texte: `${saisie.incidentsPaiement} incident(s) de paiement : préparer l'explication (date, cause, régularisation).` });
  if (saisie.nombreEtablissements >= 4) points.push({ gravite: "ATTENTION", texte: `Engagements dans ${saisie.nombreEtablissements} établissements : la banque demandera la liste et le plan de remboursement de chacun.` });
  let ecartEncours: number | null = null;
  if (dettesCompta != null && Number.isFinite(dettesCompta)) {
    ecartEncours = Math.round(saisie.encoursDeclare - dettesCompta);
    const base = Math.max(saisie.encoursDeclare, dettesCompta, 1);
    if (Math.abs(ecartEncours) / base > 0.1 && Math.abs(ecartEncours) > 500_000) {
      points.push({ gravite: "ATTENTION", texte: ecartEncours > 0
        ? `L'encours déclaré au BIC dépasse de ${fcfa(ecartEncours)} les dettes financières comptabilisées : emprunt non comptabilisé, caution donnée ou erreur à contester.`
        : `Les dettes financières comptabilisées dépassent de ${fcfa(-ecartEncours)} l'encours déclaré au BIC : prêt d'un établissement non déclarant, ou classement comptable à revoir.` });
    } else points.push({ gravite: "INFO", texte: "L'encours déclaré au BIC concorde avec la comptabilité." });
  }
  if (saisie.erreursConstatees?.trim()) points.push({ gravite: "ATTENTION", texte: `Erreurs relevées dans le rapport : ${saisie.erreursConstatees.trim()}. Le client peut les contester auprès du BIC ou de sa banque.` });
  if (!points.some((p) => p.gravite !== "INFO")) points.push({ gravite: "INFO", texte: "Aucun incident déclaré : le rapport peut être joint au dossier comme élément favorable." });
  const niveau = points.some((p) => p.gravite === "BLOQUANT") ? "DEFAVORABLE" : points.some((p) => p.gravite === "ATTENTION") ? "A_EXPLIQUER" : "FAVORABLE";
  return { niveau, points, ecartEncours };
}

/** Étape atteinte, pour l'affichage. */
export function etapeBic(r: RapportBic | null | undefined): EtapeBic | null {
  if (!r) return null;
  if (r.analyse) return "ANALYSE";
  if (r.recuLe) return "RECU";
  if (r.demandeeLe) return "DEMANDE";
  if (r.consentement) return "CONSENTEMENT";
  return null;
}

/** Texte du consentement à faire signer par le dirigeant. */
export function texteConsentement(entreprise: string, cabinet: string) {
  return `Je soussigné(e), représentant légal de ${entreprise}, autorise ${cabinet} à recevoir et analyser le rapport de solvabilité que je demande au bureau d'information sur le crédit (BIC) de l'UMOA, aux seules fins de préparer et présenter mes demandes de financement. Cette autorisation peut être retirée à tout moment.`;
}
