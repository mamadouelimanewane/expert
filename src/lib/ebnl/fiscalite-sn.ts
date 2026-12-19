// Règles fiscales des associations et ONG au Sénégal, résumées avec leurs
// sources. Elles servent de liste de contrôle pour le cabinet ; l'application
// ne décide jamais seule d'une exonération. À tenir à jour à chaque loi de finances.

export type StatutEbnl = "ASSOCIATION_DECLAREE" | "ONG_AGREEE" | "RUP" | "FONDATION_RUP" | "AUTRE";

export type FicheFiscale = {
  statut: StatutEbnl | string;
  dateDeclaration?: Date | string | null;   // récépissé de déclaration de l'association
  dateAgrement?: Date | string | null;      // arrêté d'agrément ONG
  numeroAgrement?: string | null;
  arreteDons?: boolean;                     // désignée par arrêté du ministre des Finances (dons déductibles)
  programmeDebut?: Date | string | null;    // programme d'investissement approuvé
  programmeFin?: Date | string | null;
  activitesLucratives?: boolean;
};

export const SOURCES = {
  is: "CGI (loi n° 2012-31), article 5 : exonération d'impôt sur les sociétés des associations et organismes privés sans but lucratif, dans la limite de leur objet social.",
  dons: "CGI : sont déductibles les versements aux organismes, fondations, waqf ou associations reconnus d'utilité publique désignés par arrêté du ministre chargé des Finances, dans la limite de 0,5 % du chiffre d'affaires du donateur (texte en vigueur à vérifier ; un ancien texte fixait 2 pour mille).",
  tvaOng: "Décret n° 2015-145 du 4 février 2015 : exonération de TVA limitée aux matériels, matériaux, équipements, travaux immobiliers et études acquis par l'ONG dans le cadre de ses programmes, accordée par la procédure du visa en exonération des factures définitives hors taxe ; lubrifiants et carburants exclus.",
  agrement: "Décret n° 2015-145 : l'agrément ONG est accordé par arrêté du ministre de tutelle, à une association déclarée depuis au moins deux ans ; les exonérations portent sur un programme d'investissement approuvé, pour une durée de deux ans au plus, et donnent lieu à un rapport annuel.",
} as const;

export type Point = { niveau: "OK" | "ATTENTION" | "BLOQUANT"; sujet: string; message: string; source?: string };

const annees = (d?: Date | string | null, ref = new Date()) => (d ? (ref.getTime() - new Date(d).getTime()) / (365.25 * 86_400_000) : 0);

export function controleFiscal(fiche: FicheFiscale, maintenant = new Date()): Point[] {
  const p: Point[] = [];
  p.push(fiche.activitesLucratives
    ? { niveau: "ATTENTION", sujet: "Impôt sur les sociétés", message: "Des activités lucratives sont déclarées : l'exonération ne couvre que l'objet social ; isoler ces recettes et examiner leur imposition.", source: SOURCES.is }
    : { niveau: "OK", sujet: "Impôt sur les sociétés", message: "Exonération dans la limite de l'objet social, si les activités restent non lucratives.", source: SOURCES.is });

  if (fiche.statut === "ONG_AGREEE") {
    if (!fiche.dateAgrement || !fiche.numeroAgrement) p.push({ niveau: "BLOQUANT", sujet: "Agrément ONG", message: "Date et numéro de l'arrêté d'agrément à renseigner et à conserver au dossier.", source: SOURCES.agrement });
    if (fiche.dateDeclaration && fiche.dateAgrement && annees(fiche.dateDeclaration, new Date(fiche.dateAgrement)) < 2) p.push({ niveau: "ATTENTION", sujet: "Agrément ONG", message: "L'agrément paraît antérieur aux deux ans de déclaration exigés : vérifier les pièces.", source: SOURCES.agrement });
    if (!fiche.programmeDebut || !fiche.programmeFin) p.push({ niveau: "ATTENTION", sujet: "Exonérations", message: "Aucun programme d'investissement approuvé renseigné : sans lui, pas d'exonération de droits et taxes.", source: SOURCES.agrement });
    else {
      const duree = annees(fiche.programmeDebut, new Date(fiche.programmeFin));
      if (duree > 2.01) p.push({ niveau: "ATTENTION", sujet: "Exonérations", message: "Le programme dépasse deux ans : le calendrier des exonérations ne peut excéder deux ans.", source: SOURCES.agrement });
      if (new Date(fiche.programmeFin) < maintenant) p.push({ niveau: "BLOQUANT", sujet: "Exonérations", message: "Le programme approuvé est échu : les achats ne peuvent plus être visés en exonération sans nouveau programme.", source: SOURCES.agrement });
      else p.push({ niveau: "OK", sujet: "TVA", message: "Exonération possible sur matériels, matériaux, équipements, travaux immobiliers et études du programme, par visa des factures hors taxe ; pas sur les carburants et lubrifiants, ni sur les dépenses courantes.", source: SOURCES.tvaOng });
    }
    p.push({ niveau: "ATTENTION", sujet: "Rapport annuel", message: "Prévoir le rapport annuel au ministère de tutelle et l'état des matériels exonérés.", source: SOURCES.agrement });
  } else {
    p.push({ niveau: "OK", sujet: "TVA", message: "Pas de régime d'exonération particulier hors statut d'ONG agréée : la TVA s'applique selon le droit commun.", source: SOURCES.tvaOng });
  }

  const dedu = recuOuvreDeduction(fiche);
  p.push(dedu ? { niveau: "OK", sujet: "Reçus de dons", message: "Les dons reçus peuvent ouvrir droit à déduction chez les donateurs, dans la limite légale.", source: SOURCES.dons }
    : { niveau: "ATTENTION", sujet: "Reçus de dons", message: "L'entité n'est pas désignée par arrêté du ministre des Finances : un reçu atteste le don mais n'ouvre pas droit à déduction ; ne pas l'indiquer sur le reçu.", source: SOURCES.dons });
  return p;
}

/** Un reçu n'ouvre droit à déduction que pour un organisme reconnu d'utilité publique désigné par arrêté. */
export const recuOuvreDeduction = (fiche: FicheFiscale) => (fiche.statut === "RUP" || fiche.statut === "FONDATION_RUP" || fiche.statut === "ONG_AGREEE") && !!fiche.arreteDons;

/** Plafond de déduction chez une entreprise donatrice : 0,5 % de son chiffre d'affaires. */
export const TAUX_DEDUCTION_DONS = 0.005;
export function deductionDonateur(don: number, chiffreAffaires: number) {
  const plafond = Math.max(0, chiffreAffaires) * TAUX_DEDUCTION_DONS;
  return { plafond, deductible: Math.min(don, plafond), excedent: Math.max(0, don - plafond) };
}
