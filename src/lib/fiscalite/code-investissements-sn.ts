// Éligibilité au Code des investissements du Sénégal (loi n° 2025-16 du 27 septembre 2025, JO n° 7853 du
// 2 octobre 2025). Le questionnaire rassemble les faits utiles à la demande d'agrément et signale ce qui doit
// être vérifié dans le texte et ses décrets.
//
// Le seuil minimal d'investissement n'est pas fixé ici : les sources de presse consultées divergent. Le cabinet
// le saisit lui-même, une fois vérifié dans le Journal officiel ; tant qu'il manque, le résultat le signale.

export const SOURCES_CODE_INVESTISSEMENTS = [
  { libelle: "Journal officiel n° 7853 du 2 octobre 2025 (référence CNUCED)", url: "https://investmentpolicy.unctad.org/investment-policy-monitor/measures/5223/adopts-new-investment-code-to-enhance-legal-certainty-and-streamline-processes" },
  { libelle: "Dépliant officiel du Code des investissements 2025", url: "https://www.au-senegal.com/IMG/pdf/codedesiivestissements2025_depliant_francais.pdf" },
  { libelle: "Deloitte Société d'Avocats — Sénégal : principales réformes 2025-2026", url: "https://blog.avocats.deloitte.fr/senegal-les-principales-reformes-de-2025-2026/" },
];

export type ReponsesCodeInvestissements = {
  montantProgramme: number;
  /// Activité principale du projet
  activite: string;
  negoce: boolean;
  localisation: "DAKAR" | "AUTRE_REGION" | "";
  /// Création, extension, renouvellement
  nature: "CREATION" | "EXTENSION" | "RENOUVELLEMENT" | "";
  emploisPrevus: number;
  acquisitionsLocales: number;
  importations: number;
  /// Le projet comporte-t-il des engagements sociaux ou environnementaux (investissement socialement responsable) ?
  engagementsSocialementResponsables: boolean;
  /// Projet présenté comme stratégique par son ampleur ou son secteur
  projetStrategique: boolean;
  investissementCommence: boolean;
  piecesDisponibles: string[];
};

export const PIECES_AGREMENT = [
  { cle: "STATUTS", libelle: "Statuts et immatriculation (RCCM, NINEA)" },
  { cle: "ETUDE", libelle: "Étude de faisabilité ou business plan du projet" },
  { cle: "PROGRAMME", libelle: "Programme d'investissement chiffré" },
  { cle: "LISTES", libelle: "Listes des matériels, travaux et services à acquérir (locaux et importés)" },
  { cle: "FINANCEMENT", libelle: "Plan de financement (apport, emprunts, accords bancaires)" },
  { cle: "EMPLOIS", libelle: "Plan de recrutement" },
  { cle: "FONCIER", libelle: "Justificatif du site (titre, bail ou attribution)" },
  { cle: "FISCAL", libelle: "Attestations de régularité fiscale et sociale" },
] as const;

export type ResultatCodeInvestissements = {
  statut: "A_DEPOSER" | "A_EXAMINER" | "PEU_PROBABLE" | "INCOMPLET";
  synthese: string;
  regimes: string[];
  points: { gravite: "INFO" | "ATTENTION" | "BLOQUANT"; texte: string }[];
  piecesManquantes: string[];
  avantagesSignales: string[];
};

export function evaluerCodeInvestissements(r: ReponsesCodeInvestissements, seuilMinimum: number | null): ResultatCodeInvestissements {
  const points: ResultatCodeInvestissements["points"] = [];
  const regimes = ["Régime de droit commun du Code"];
  if (!r.montantProgramme || !r.activite.trim() || !r.localisation || !r.nature) {
    return { statut: "INCOMPLET", synthese: "Renseignez au moins le montant du programme, l'activité, la localisation et la nature du projet.", regimes: [], points: [], piecesManquantes: [], avantagesSignales: [] };
  }
  if (r.negoce) points.push({ gravite: "BLOQUANT", texte: "Activité de négoce (revente en l'état) : le Code de 2004 l'excluait expressément ; vérifier sa situation dans le texte de 2025 avant d'aller plus loin." });
  if (seuilMinimum == null) points.push({ gravite: "ATTENTION", texte: "Seuil minimal d'investissement non renseigné par le cabinet : le vérifier dans le Journal officiel n° 7853 et le saisir dans les paramètres de l'écran." });
  else if (r.montantProgramme < seuilMinimum) points.push({ gravite: "BLOQUANT", texte: `Programme de ${r.montantProgramme.toLocaleString("fr-FR")} FCFA, sous le seuil saisi par le cabinet (${seuilMinimum.toLocaleString("fr-FR")} FCFA).` });
  if (r.investissementCommence) points.push({ gravite: "ATTENTION", texte: "Investissement déjà commencé : les avantages de la phase d'investissement portent sur les acquisitions prévues par l'agrément ; déposer la demande avant les prochaines acquisitions." });
  if (r.engagementsSocialementResponsables) regimes.push("Investissement socialement responsable (ISR) : conditions à vérifier");
  if (r.projetStrategique) regimes.push("Investissement stratégique : conditions à vérifier");
  points.push({ gravite: "INFO", texte: r.localisation === "DAKAR"
    ? "Projet situé à Dakar : la durée de la phase d'investissement est différenciée selon la région ; vérifier la durée applicable."
    : "Projet hors de Dakar : le Code module les incitations selon la localisation (territorialisation) ; vérifier la durée et les avantages applicables à la région." });
  if (r.emploisPrevus > 0) points.push({ gravite: "INFO", texte: `${r.emploisPrevus} emploi(s) prévu(s) : à présenter dans la demande, l'emploi fait partie des engagements suivis.` });
  const avantagesSignales = [
    r.acquisitionsLocales > 0 ? `Suspension de la TVA sur les acquisitions locales en phase d'investissement (acquisitions prévues : ${r.acquisitionsLocales.toLocaleString("fr-FR")} FCFA).` : "",
    r.importations > 0 ? `Exonérations douanières en phase d'investissement, sur les listes approuvées (importations prévues : ${r.importations.toLocaleString("fr-FR")} FCFA).` : "",
    "Crédit d'impôt pour l'investissement en phase d'exploitation, après notification du démarrage des activités.",
  ].filter(Boolean);
  const piecesManquantes = PIECES_AGREMENT.filter((p) => !r.piecesDisponibles.includes(p.cle)).map((p) => p.libelle);
  const bloque = points.some((p) => p.gravite === "BLOQUANT");
  const statut: ResultatCodeInvestissements["statut"] = bloque ? "PEU_PROBABLE" : seuilMinimum == null || piecesManquantes.length ? "A_EXAMINER" : "A_DEPOSER";
  const synthese = bloque
    ? "Un point bloque l'éligibilité : le lever ou le vérifier dans le texte avant de préparer la demande."
    : statut === "A_DEPOSER"
      ? "Le projet paraît pouvoir prétendre à l'agrément : la demande peut être préparée, puis les listes de matériels, travaux et services soumises à approbation."
      : "Le projet peut être examiné : compléter les vérifications et les pièces avant de déposer la demande d'agrément.";
  return { statut, synthese, regimes, points, piecesManquantes, avantagesSignales };
}

export const ETAPES_AGREMENT = [
  "Dépôt de la demande d'agrément, puis approbation des listes de matériels, travaux et services.",
  "Bénéfice des incitations de la phase d'investissement (TVA suspendue, exonérations douanières) sur les listes approuvées.",
  "Notification du démarrage des activités et obtention de l'agrément en phase d'exploitation (crédit d'impôt).",
  "Suivi des engagements par le comité technique de suivi : suspension ou retrait des avantages en cas de manquement.",
];
