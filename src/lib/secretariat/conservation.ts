// Durées de conservation des documents. Seule la règle des dix ans pour les livres et pièces comptables vient de
// l'Acte uniforme relatif au droit comptable (à vérifier dans le texte) ; les autres durées sont une politique
// du cabinet, réglable, à confronter aux règles fiscales et sociales du pays.

export type Categorie = "COMPTABLE" | "FISCAL" | "SOCIAL" | "JURIDIQUE" | "CORRESPONDANCE" | "AUTRE";

export const CATEGORIES: Record<Categorie, { libelle: string; annees: number; base: string }> = {
  COMPTABLE: { libelle: "Livres et pièces comptables", annees: 10, base: "Acte uniforme relatif au droit comptable et à l'information financière : conservation pendant dix ans (à vérifier dans le texte)" },
  FISCAL: { libelle: "Déclarations fiscales et accusés de dépôt", annees: 10, base: "Politique du cabinet (au moins la durée du droit de reprise de l'administration)" },
  SOCIAL: { libelle: "Paie et documents sociaux", annees: 10, base: "Politique du cabinet, à confronter au code du travail et aux règles de la caisse sociale" },
  JURIDIQUE: { libelle: "Statuts, procès-verbaux, actes", annees: 30, base: "Politique du cabinet : conservation longue des actes de la société" },
  CORRESPONDANCE: { libelle: "Correspondance", annees: 5, base: "Politique du cabinet" },
  AUTRE: { libelle: "Autres documents", annees: 5, base: "Politique du cabinet" },
};

export const SOURCE_CONSERVATION = { libelle: "Lextenso — Le numérique au service du droit de l'OHADA : conservation juridique et archivage", url: "https://www.labase-lextenso.fr/ouvrages/le-numerique-au-service-du-droit-de-l-ohada-et-des-etats-parties-9782275053165/chapitre-3-la-conservation-juridique-et-l-archivage-technique-9782275053165-178" };

/** Catégorie déduite du type et du nom du document. */
export function categorieDocument(type: string | null | undefined, nom: string | null | undefined): Categorie {
  const t = `${type ?? ""} ${nom ?? ""}`.toLowerCase();
  if (/statut|proc[eè]s|pv[ _-]|assembl|kbis|rccm|acte/.test(t)) return "JURIDIQUE";
  if (/bulletin|paie|salaire|cnps|css|ipres|contrat de travail/.test(t)) return "SOCIAL";
  if (/d[ée]claration|liasse|tva|imp[oô]t|accus[ée]|quittance|dgi|dgid/.test(t)) return "FISCAL";
  if (/facture|relev[ée]|banque|re[çc]u|grand livre|journal|balance|bilan|etats? financiers|invoice|receipt/.test(t)) return "COMPTABLE";
  if (/courrier|lettre|mail/.test(t)) return "CORRESPONDANCE";
  return "AUTRE";
}

/** Fin de conservation : fin de l'année du document + durée. */
export function finConservation(date: Date, annees: number) {
  return new Date(Date.UTC(date.getUTCFullYear() + annees, 11, 31));
}
