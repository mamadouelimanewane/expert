// Formes juridiques des clients et ce qu'elles déclenchent dans Cabinet 360.
// Sources : Acte uniforme OHADA relatif au droit des sociétés commerciales et du GIE (AUSCGIE),
// Acte uniforme relatif au droit des sociétés coopératives (15 décembre 2010, en vigueur le 15 mai 2011),
// Acte uniforme relatif au droit commercial général (entreprenant), Code général des impôts du Sénégal
// (art. 4 : option pour l'IS ; art. 134 et suivants : CGU). Les statuts et les textes en vigueur font foi.

export type Imposition = "IS" | "TRANSPARENCE" | "PERSONNE_PHYSIQUE" | "SYCEBNL" | "A_DETERMINER";
export type Membres = "AUCUN" | "QUOTE_PART" | "PARTS";
export type FicheForme = {
  libelle: string; famille: string; texte: string; referentiel: "SYSCOHADA" | "SYCEBNL";
  imposition: Imposition; membres: Membres; affectation: "AUCUNE" | "QUOTE_PART" | "RISTOURNE" | "DIVIDENDES";
  obligations: string[];
};

const AG = "Assemblée annuelle d'approbation des comptes dans les six mois de la clôture";
const DEPOT = "Dépôt des états financiers annuels";
const OPTION_IS = "Option possible pour l'impôt sur les sociétés, à notifier avant la fin du quatrième mois de l'exercice ; définitive et irrévocable (CGI, art. 4)";

export const FORMES_JURIDIQUES: Record<string, FicheForme> = {
  SA: { libelle: "Société anonyme", famille: "Sociétés de capitaux", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "IS", membres: "AUCUN", affectation: "DIVIDENDES", obligations: [AG, "Commissaire aux comptes obligatoire", DEPOT] },
  SAS: { libelle: "Société par actions simplifiée", famille: "Sociétés de capitaux", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "IS", membres: "AUCUN", affectation: "DIVIDENDES", obligations: [AG, "Commissaire aux comptes selon les seuils (voir le module Commissariat aux comptes)", DEPOT] },
  SASU: { libelle: "SAS unipersonnelle", famille: "Sociétés de capitaux", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "IS", membres: "AUCUN", affectation: "DIVIDENDES", obligations: ["Décision de l'associé unique sur les comptes dans les six mois de la clôture", "Commissaire aux comptes selon les seuils", DEPOT] },
  SARL: { libelle: "Société à responsabilité limitée", famille: "Sociétés de capitaux", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "IS", membres: "PARTS", affectation: "DIVIDENDES", obligations: [AG, "Commissaire aux comptes au-delà de deux des trois seuils (AUSCGIE, art. 376)", DEPOT] },
  SUARL: { libelle: "SARL unipersonnelle", famille: "Sociétés de capitaux", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "A_DETERMINER", membres: "PARTS", affectation: "DIVIDENDES", obligations: ["Décision de l'associé unique sur les comptes dans les six mois de la clôture", "Commissaire aux comptes au-delà de deux des trois seuils", DEPOT, `Si l'associé unique est une personne physique : ${OPTION_IS}`] },
  SNC: { libelle: "Société en nom collectif", famille: "Sociétés de personnes", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "TRANSPARENCE", membres: "QUOTE_PART", affectation: "QUOTE_PART", obligations: [AG, "Associés imposés chacun sur leur part du bénéfice, sauf option", OPTION_IS, DEPOT] },
  SCS: { libelle: "Société en commandite simple", famille: "Sociétés de personnes", texte: "AUSCGIE", referentiel: "SYSCOHADA", imposition: "TRANSPARENCE", membres: "QUOTE_PART", affectation: "QUOTE_PART", obligations: [AG, "Commandités imposés sur leur part, sauf option", OPTION_IS, DEPOT] },
  GIE: { libelle: "Groupement d'intérêt économique", famille: "Groupements", texte: "AUSCGIE (art. 869 et suivants)", referentiel: "SYSCOHADA", imposition: "TRANSPARENCE", membres: "QUOTE_PART", affectation: "QUOTE_PART", obligations: ["Contrôle de la gestion et des comptes organisé par le contrat de groupement ; commissaire aux comptes notamment en cas d'émission d'obligations", "Membres imposés chacun sur leur part du résultat, sauf option", OPTION_IS, "Répartition du résultat entre les membres selon le contrat", DEPOT] },
  SCOOPS: { libelle: "Société coopérative simplifiée", famille: "Coopératives", texte: "Acte uniforme relatif au droit des sociétés coopératives", referentiel: "SYSCOHADA", imposition: "A_DETERMINER", membres: "PARTS", affectation: "RISTOURNE", obligations: ["Registre des coopérateurs et des parts sociales", "Assemblée générale annuelle : comptes, affectation de l'excédent et ristournes selon les statuts", DEPOT, "Régime fiscal à déterminer selon l'objet de la coopérative"] },
  COOPCA: { libelle: "Société coopérative avec conseil d'administration", famille: "Coopératives", texte: "Acte uniforme relatif au droit des sociétés coopératives", referentiel: "SYSCOHADA", imposition: "A_DETERMINER", membres: "PARTS", affectation: "RISTOURNE", obligations: ["Registre des coopérateurs et des parts sociales", "Conseil d'administration et conseil de surveillance selon les statuts", "Assemblée générale annuelle : comptes, affectation de l'excédent et ristournes", DEPOT, "Régime fiscal à déterminer selon l'objet de la coopérative"] },
  SCI: { libelle: "Société civile immobilière", famille: "Sociétés civiles", texte: "Droit sénégalais (aucun Acte uniforme OHADA)", referentiel: "SYSCOHADA", imposition: "TRANSPARENCE", membres: "QUOTE_PART", affectation: "QUOTE_PART", obligations: ["Associés imposés sur leur part (revenus fonciers), sauf option", OPTION_IS, "Approbation annuelle des comptes selon les statuts"] },
  SCP: { libelle: "Société civile professionnelle", famille: "Sociétés civiles", texte: "Droit sénégalais et règles de la profession", referentiel: "SYSCOHADA", imposition: "TRANSPARENCE", membres: "QUOTE_PART", affectation: "QUOTE_PART", obligations: ["Associés imposés sur leur part, sauf option", OPTION_IS, "Approbation annuelle des comptes selon les statuts"] },
  EI: { libelle: "Entreprise individuelle", famille: "Personnes physiques", texte: "AUDCG", referentiel: "SYSCOHADA", imposition: "PERSONNE_PHYSIQUE", membres: "AUCUN", affectation: "AUCUNE", obligations: ["Impôt sur le revenu, ou CGU si l'exploitant y est éligible", "Système minimal de trésorerie possible sous les seuils de l'AUDCIF"] },
  ENTREPRENANT: { libelle: "Entreprenant", famille: "Personnes physiques", texte: "AUDCG (statut de l'entreprenant)", referentiel: "SYSCOHADA", imposition: "PERSONNE_PHYSIQUE", membres: "AUCUN", affectation: "AUCUNE", obligations: ["Livre chronologique des recettes et registre des achats (AUDCG)", "CGU si le chiffre d'affaires reste sous le seuil, sinon régime réel"] },
  SUCCURSALE: { libelle: "Succursale d'une société étrangère", famille: "Établissements", texte: "AUSCGIE (art. 116 et suivants)", referentiel: "SYSCOHADA", imposition: "IS", membres: "AUCUN", affectation: "AUCUNE", obligations: ["Impôt sur les bénéfices réalisés au Sénégal", "Apport à une société de droit local au plus tard deux ans après la création, sauf dispense (AUSCGIE, art. 120)", "Suivi des refacturations avec la maison mère"] },
  ASSOCIATION: { libelle: "Association, ONG ou fondation", famille: "Entités à but non lucratif", texte: "SYCEBNL", referentiel: "SYCEBNL", imposition: "SYCEBNL", membres: "AUCUN", affectation: "AUCUNE", obligations: ["Tenue selon le SYCEBNL : voir l'espace Associations & ONG"] },
};

export const CODES_FORMES = Object.keys(FORMES_JURIDIQUES);

/** Ramène les écritures libres (« SARL U », « s.a. », « Scoop ») à un code du catalogue. */
export function codeForme(x: string | null | undefined): string | null {
  const f = (x ?? "").toUpperCase().replace(/[^A-Z]/g, "");
  if (!f) return null;
  if (f === "SAU") return "SA";
  if (f === "SARLU") return "SUARL";
  if (f === "SCOOP" || f === "COOPERATIVE") return "SCOOPS";
  if (f === "COOPCA" || f === "SCOOPCA") return "COOPCA";
  if (f === "EIRL" || f === "INDIVIDUELLE") return "EI";
  return f in FORMES_JURIDIQUES ? f : null;
}

/** Imposition effective, compte tenu de l'option pour l'IS. */
export function impositionEffective(code: string | null, optionIS: boolean): { regime: Imposition | "IS_OPTION"; libelle: string } {
  const f = code ? FORMES_JURIDIQUES[code] : null;
  if (!f) return { regime: "A_DETERMINER", libelle: "Forme juridique non renseignée" };
  const optable = f.imposition === "TRANSPARENCE" || code === "SUARL";
  if (optable && optionIS) return { regime: "IS_OPTION", libelle: "Impôt sur les sociétés, sur option (CGI, art. 4)" };
  return { regime: f.imposition, libelle: {
    IS: "Impôt sur les sociétés",
    TRANSPARENCE: "Transparence : chaque membre est imposé sur sa part du résultat",
    PERSONNE_PHYSIQUE: "Impôt sur le revenu de l'exploitant, ou CGU s'il y est éligible",
    SYCEBNL: "Régime des entités à but non lucratif",
    A_DETERMINER: code === "SUARL" ? "Selon l'associé unique : personne physique (transparence, option possible) ou personne morale (IS)" : "À déterminer selon l'objet et les textes",
  }[f.imposition] };
}

/** Délai d'apport d'une succursale à une société de droit local (deux ans, AUSCGIE art. 120). */
export function echeanceSuccursale(dateCreation: Date | string | null, aujourdHui = new Date()) {
  if (!dateCreation) return null;
  const d = new Date(dateCreation);
  const echeance = new Date(Date.UTC(d.getUTCFullYear() + 2, d.getUTCMonth(), d.getUTCDate()));
  const jours = Math.ceil((echeance.getTime() - aujourdHui.getTime()) / 86_400_000);
  return { echeance, jours, depasse: jours < 0, proche: jours >= 0 && jours <= 180 };
}
