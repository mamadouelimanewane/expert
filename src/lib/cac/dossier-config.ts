// Dossier annuel du commissaire aux comptes : sections fondées sur les normes ISA, décrites par configuration.
// Chaque section garde ses points de contrôle (états), ses lignes (tableaux) et ses champs. Les fonctions
// d'évaluation signalent ce qui manque ou bloque ; elles ne remplacent pas le jugement professionnel.
//
// ISA 570 (révisée 2024) et ISA 240 (révisée) s'appliquent aux audits des périodes ouvertes à compter du
// 15 décembre 2026 (IAASB) ; leur reprise par chaque ordre national reste à vérifier.

export type TypeChamp = "texte" | "long" | "nombre" | "date" | "choix";
export type Champ = { cle: string; libelle: string; type: TypeChamp; options?: [string, string][]; aide?: string };
export type Point = { cle: string; libelle: string; aide?: string };
export type Colonne = Champ & { largeur?: "court" | "moyen" | "long" };

export type ConfigSection = {
  cle: CleSection;
  titre: string;
  norme: string;
  description: string;
  /// Valeurs possibles d'un point de contrôle
  etats?: [string, string][];
  groupes?: { titre: string; points: Point[] }[];
  champs?: Champ[];
  lignes?: { titre: string; colonnes: Colonne[]; modele?: Record<string, string>[] };
  lignesSecondaires?: { cle: string; titre: string; colonnes: Colonne[] };
};

export type CleSection = "CONTINUITE" | "FRAUDE" | "RISQUES" | "ESTIMATIONS" | "PARTIES_LIEES" | "ANALYTIQUES" | "EVENEMENTS" | "AFFIRMATION" | "RECOMMANDATIONS" | "REVUE_QUALITE";

export type ValeurSection = {
  etats?: Record<string, { etat: string; note?: string }>;
  lignes?: Record<string, string>[];
  secondaires?: Record<string, Record<string, string>[]>;
  champs?: Record<string, string>;
};
export type Sections = Partial<Record<CleSection, ValeurSection>>;

const FAIT: [string, string][] = [["A_FAIRE", "À faire"], ["FAIT", "Fait"], ["SANS_OBJET", "Sans objet"]];
const PRESENCE: [string, string][] = [["A_EVALUER", "À évaluer"], ["PRESENT", "Présent"], ["ABSENT", "Absent"]];
const NIVEAU: [string, string][] = [["FAIBLE", "Faible"], ["MOYEN", "Moyen"], ["ELEVE", "Élevé"]];
const OUI_NON: [string, string][] = [["", "—"], ["OUI", "Oui"], ["NON", "Non"]];

export const CONCLUSIONS_CONTINUITE: [string, string][] = [
  ["", "—"],
  ["PAS_D_INCERTITUDE", "Pas d'incertitude significative"],
  ["INCERTITUDE_MENTIONNEE", "Incertitude significative, correctement décrite en annexe"],
  ["INCERTITUDE_NON_MENTIONNEE", "Incertitude significative, information insuffisante en annexe"],
  ["PRINCIPE_INAPPROPRIE", "Principe de continuité inapproprié"],
];

export const CYCLES = ["Ventes et clients", "Achats et fournisseurs", "Stocks", "Immobilisations", "Trésorerie", "Personnel", "Impôts et taxes", "Capitaux propres et emprunts", "Provisions et litiges"];
export const ASSERTIONS: [string, string][] = [["EXISTENCE", "Existence / réalité"], ["EXHAUSTIVITE", "Exhaustivité"], ["EVALUATION", "Évaluation"], ["SEPARATION", "Séparation des exercices"], ["DROITS", "Droits et obligations"], ["PRESENTATION", "Présentation"]];

export const SECTIONS: ConfigSection[] = [
  {
    cle: "CONTINUITE", titre: "Continuité d'exploitation", norme: "ISA 570 (révisée 2024)",
    description: "L'auditeur évalue dans toutes les missions l'analyse de continuité de la direction, sur au moins 12 mois à compter de la date d'approbation des états financiers. Les indicateurs ci-dessous sont pré-remplis depuis la balance quand elle est dans Cabinet 360.",
    etats: FAIT,
    groupes: [{ titre: "Travaux", points: [
      { cle: "ANALYSE_DIRECTION", libelle: "Analyse de continuité de la direction obtenue et évaluée", aide: "Hypothèses, période couverte, plans d'action." },
      { cle: "PREVISIONS", libelle: "Prévisions de trésorerie examinées et rapprochées des réalisations récentes" },
      { cle: "FINANCEMENTS", libelle: "Financements et soutiens confirmés (accords bancaires, lettres de soutien)" },
      { cle: "EVENEMENTS", libelle: "Événements postérieurs pris en compte jusqu'à la date du rapport" },
      { cle: "DECLARATIONS", libelle: "Déclarations écrites de la direction sur la continuité" },
      { cle: "GOUVERNANCE", libelle: "Échanges avec les personnes constituant le gouvernement d'entreprise" },
    ] }],
    champs: [
      { cle: "dateApprobation", libelle: "Date prévue d'approbation des états financiers", type: "date" },
      { cle: "finPeriodeDirection", libelle: "Fin de la période couverte par l'analyse de la direction", type: "date" },
      { cle: "conclusion", libelle: "Conclusion", type: "choix", options: CONCLUSIONS_CONTINUITE },
      { cle: "synthese", libelle: "Synthèse des travaux et du jugement", type: "long" },
    ],
    lignes: { titre: "Indicateurs relevés", colonnes: [
      { cle: "indicateur", libelle: "Indicateur", type: "texte", largeur: "long" },
      { cle: "constat", libelle: "Constat", type: "texte", largeur: "long" },
      { cle: "gravite", libelle: "Gravité", type: "choix", options: NIVEAU },
    ] },
  },
  {
    cle: "FRAUDE", titre: "Risques de fraude", norme: "ISA 240 (révisée)",
    description: "Optique « fraude » tout au long de la mission : facteurs de risque, entretiens, risques présumés, réponses et fraudes suspectées. Les tests des écritures se font dans l'écran Criblage des écritures.",
    etats: PRESENCE,
    groupes: [
      { titre: "Facteurs de risque de fraude", points: [
        { cle: "INCITATIONS", libelle: "Incitations ou pressions (objectifs, covenants, primes, difficultés)" },
        { cle: "OPPORTUNITES", libelle: "Opportunités (contrôles faibles, opérations complexes, direction dominante)" },
        { cle: "RATIONALISATION", libelle: "Attitudes ou rationalisation (litiges passés, pression sur les délais de l'audit)" },
      ] },
      { titre: "Entretiens et discussions (marquer « Présent » quand ils ont eu lieu)", points: [
        { cle: "ENTRETIEN_DIRECTION", libelle: "Entretien avec la direction sur le risque de fraude et les fraudes connues" },
        { cle: "ENTRETIEN_GOUVERNANCE", libelle: "Entretien avec le gouvernement d'entreprise (conseil, comité d'audit)" },
        { cle: "ENTRETIEN_AUTRES", libelle: "Entretiens avec d'autres personnes (audit interne, comptabilité, juridique)" },
        { cle: "DISCUSSION_EQUIPE", libelle: "Discussion de l'équipe d'audit sur les points de vulnérabilité" },
      ] },
    ],
    champs: [
      { cle: "risqueProduits", libelle: "Risque présumé : comptabilisation des produits", type: "choix", options: [["", "—"], ["RETENU", "Retenu"], ["REFUTE", "Réfuté (justification requise)"]] },
      { cle: "justificationProduits", libelle: "Justification de la réfutation", type: "long" },
      { cle: "testsEcritures", libelle: "Tests des écritures (contournement des contrôles par la direction, risque toujours retenu)", type: "choix", options: [["", "—"], ["A_FAIRE", "À faire"], ["FAIT", "Fait"]] },
      { cle: "pointCleFraude", libelle: "Point clé de l'audit lié à la fraude envisagé", type: "long" },
    ],
    lignes: { titre: "Risques de fraude identifiés et réponses", colonnes: [
      { cle: "risque", libelle: "Risque", type: "texte", largeur: "long" },
      { cle: "assertion", libelle: "Assertion", type: "choix", options: [["", "—"], ...ASSERTIONS] },
      { cle: "reponse", libelle: "Réponse d'audit", type: "texte", largeur: "long" },
      { cle: "conclusion", libelle: "Conclusion", type: "texte", largeur: "moyen" },
    ] },
    lignesSecondaires: { cle: "suspectees", titre: "Fraudes avérées ou suspectées", colonnes: [
      { cle: "date", libelle: "Date", type: "date" },
      { cle: "description", libelle: "Description", type: "texte", largeur: "long" },
      { cle: "montant", libelle: "Montant", type: "nombre" },
      { cle: "communiqueLe", libelle: "Communiquée au gouvernement le", type: "date" },
      { cle: "suite", libelle: "Suite donnée", type: "texte", largeur: "moyen" },
    ] },
  },
  {
    cle: "RISQUES", titre: "Évaluation des risques et réponses", norme: "ISA 315 (révisée 2019) et ISA 330",
    description: "Risques d'anomalies significatives par cycle et assertion, risque inhérent, risques importants et procédures prévues en réponse.",
    lignes: { titre: "Matrice des risques", colonnes: [
      { cle: "cycle", libelle: "Cycle", type: "texte", largeur: "moyen" },
      { cle: "assertion", libelle: "Assertion", type: "choix", options: [["", "—"], ...ASSERTIONS] },
      { cle: "risque", libelle: "Risque identifié", type: "texte", largeur: "long" },
      { cle: "inherent", libelle: "Risque inhérent", type: "choix", options: [["", "—"], ...NIVEAU] },
      { cle: "important", libelle: "Risque important", type: "choix", options: OUI_NON },
      { cle: "reponse", libelle: "Procédures en réponse", type: "texte", largeur: "long" },
      { cle: "conclusion", libelle: "Conclusion", type: "texte", largeur: "moyen" },
    ], modele: CYCLES.map((cycle) => ({ cycle })) },
  },
  {
    cle: "ESTIMATIONS", titre: "Estimations comptables", norme: "ISA 540 (révisée)",
    description: "Provisions, dépréciations, indemnités de fin de carrière, durées d'amortissement : degré d'incertitude, approche retenue, indices de biais de la direction.",
    etats: FAIT,
    groupes: [{ titre: "Travaux", points: [
      { cle: "RETROSPECTIVE", libelle: "Revue rétrospective des estimations de l'exercice précédent (dénouement réel)" },
      { cle: "BIAIS", libelle: "Recherche d'indices de biais de la direction dans l'ensemble des estimations" },
    ] }],
    lignes: { titre: "Estimations", colonnes: [
      { cle: "estimation", libelle: "Estimation", type: "texte", largeur: "long" },
      { cle: "montant", libelle: "Montant", type: "nombre" },
      { cle: "incertitude", libelle: "Incertitude", type: "choix", options: [["", "—"], ...NIVEAU] },
      { cle: "approche", libelle: "Approche", type: "choix", options: [["", "—"], ["PROCESSUS", "Test du processus de la direction"], ["INDEPENDANTE", "Estimation indépendante"], ["POSTERIEURS", "Événements postérieurs"]] },
      { cle: "conclusion", libelle: "Conclusion", type: "texte", largeur: "moyen" },
    ], modele: [{ estimation: "Dépréciation des créances clients" }, { estimation: "Provisions pour risques et litiges" }, { estimation: "Indemnités de fin de carrière" }, { estimation: "Dépréciation des stocks" }] },
  },
  {
    cle: "PARTIES_LIEES", titre: "Parties liées", norme: "ISA 550",
    description: "Liste des parties liées obtenue de la direction, rapprochée des conventions réglementées ; transactions hors du cours normal des affaires.",
    etats: FAIT,
    groupes: [{ titre: "Travaux", points: [
      { cle: "LISTE", libelle: "Liste des parties liées obtenue de la direction" },
      { cle: "RAPPROCHEMENT", libelle: "Rapprochement avec les conventions réglementées et les procès-verbaux" },
      { cle: "HORS_COURS", libelle: "Recherche des transactions hors du cours normal des affaires" },
    ] }],
    lignes: { titre: "Transactions avec les parties liées", colonnes: [
      { cle: "partie", libelle: "Partie liée", type: "texte", largeur: "moyen" },
      { cle: "relation", libelle: "Relation", type: "texte", largeur: "moyen" },
      { cle: "transaction", libelle: "Transaction", type: "texte", largeur: "long" },
      { cle: "montant", libelle: "Montant", type: "nombre" },
      { cle: "autorisee", libelle: "Convention autorisée", type: "choix", options: [["", "—"], ["OUI", "Oui"], ["NON", "Non"], ["SANS_OBJET", "Courante, sans objet"]] },
    ] },
  },
  {
    cle: "ANALYTIQUES", titre: "Procédures analytiques", norme: "ISA 520",
    description: "Comparaison de l'exercice avec le précédent (ou avec une attente) ; tout écart au-delà du seuil doit être expliqué et corroboré. Pré-rempli depuis la balance quand elle est dans Cabinet 360.",
    champs: [{ cle: "seuilPct", libelle: "Seuil d'écart à expliquer (%)", type: "nombre" }],
    lignes: { titre: "Postes analysés", colonnes: [
      { cle: "poste", libelle: "Poste", type: "texte", largeur: "moyen" },
      { cle: "n", libelle: "Exercice", type: "nombre" },
      { cle: "n1", libelle: "Exercice précédent", type: "nombre" },
      { cle: "explication", libelle: "Explication et corroboration", type: "texte", largeur: "long" },
    ] },
  },
  {
    cle: "EVENEMENTS", titre: "Événements postérieurs à la clôture", norme: "ISA 560",
    description: "Procédures jusqu'à la date du rapport, et traitement des événements identifiés (avec ou sans ajustement des comptes).",
    etats: FAIT,
    groupes: [{ titre: "Procédures", points: [
      { cle: "PV", libelle: "Lecture des procès-verbaux postérieurs à la clôture" },
      { cle: "SITUATION", libelle: "Lecture de la dernière situation intermédiaire disponible" },
      { cle: "LITIGES", libelle: "Interrogation des avocats et conseils sur les litiges" },
      { cle: "DIRECTION", libelle: "Entretien avec la direction sur les événements survenus" },
    ] }],
    champs: [{ cle: "dateRapport", libelle: "Date prévue du rapport", type: "date" }],
    lignes: { titre: "Événements identifiés", colonnes: [
      { cle: "date", libelle: "Date", type: "date" },
      { cle: "description", libelle: "Événement", type: "texte", largeur: "long" },
      { cle: "type", libelle: "Nature", type: "choix", options: [["", "—"], ["AJUSTANT", "Entraîne un ajustement"], ["NON_AJUSTANT", "À mentionner en annexe"]] },
      { cle: "traitement", libelle: "Traitement dans les comptes", type: "texte", largeur: "moyen" },
    ] },
  },
  {
    cle: "AFFIRMATION", titre: "Déclarations écrites de la direction", norme: "ISA 580",
    description: "Lettre d'affirmation datée au plus près du rapport, et au plus tard à sa date. Le texte est généré à partir des déclarations cochées.",
    etats: [["RETENUE", "Retenue"], ["NON_RETENUE", "Non retenue"]],
    groupes: [{ titre: "Déclarations", points: [
      { cle: "RESPONSABILITE", libelle: "Responsabilité de l'établissement des états financiers selon le référentiel SYSCOHADA révisé" },
      { cle: "INFORMATIONS", libelle: "Mise à disposition de toutes les informations et de tous les accès demandés" },
      { cle: "EXHAUSTIVITE", libelle: "Enregistrement de toutes les opérations dans les comptes" },
      { cle: "FRAUDE", libelle: "Communication des fraudes avérées ou suspectées et de l'évaluation du risque de fraude" },
      { cle: "LOIS", libelle: "Communication des cas de non-respect des textes légaux et réglementaires" },
      { cle: "PARTIES_LIEES", libelle: "Communication de l'identité des parties liées et des transactions avec elles" },
      { cle: "ESTIMATIONS", libelle: "Caractère raisonnable des hypothèses retenues pour les estimations" },
      { cle: "EVENEMENTS", libelle: "Traitement de tous les événements postérieurs à la clôture" },
      { cle: "LITIGES", libelle: "Communication de tous les litiges et réclamations connus" },
      { cle: "CONTINUITE", libelle: "Plans de la direction et appréciation de la continuité d'exploitation" },
      { cle: "ANOMALIES", libelle: "Caractère non significatif des anomalies non corrigées (liste jointe)" },
    ] }],
    champs: [
      { cle: "signataires", libelle: "Signataires (nom et fonction)", type: "texte" },
      { cle: "dateLettre", libelle: "Date de la lettre", type: "date" },
    ],
  },
  {
    cle: "RECOMMANDATIONS", titre: "Lettre de recommandations", norme: "ISA 265",
    description: "Faiblesses du contrôle interne relevées pendant la mission ; les faiblesses significatives sont communiquées par écrit au gouvernement d'entreprise.",
    champs: [{ cle: "communiqueLe", libelle: "Lettre adressée au gouvernement d'entreprise le", type: "date" }],
    lignes: { titre: "Faiblesses relevées", colonnes: [
      { cle: "constat", libelle: "Constat", type: "texte", largeur: "long" },
      { cle: "risque", libelle: "Risque", type: "texte", largeur: "moyen" },
      { cle: "recommandation", libelle: "Recommandation", type: "texte", largeur: "long" },
      { cle: "gravite", libelle: "Gravité", type: "choix", options: [["", "—"], ["SIGNIFICATIVE", "Faiblesse significative"], ["AUTRE", "Autre faiblesse"]] },
      { cle: "reponse", libelle: "Réponse de la direction", type: "texte", largeur: "moyen" },
    ] },
  },
  {
    cle: "REVUE_QUALITE", titre: "Revue de qualité de la mission", norme: "ISQM 2 et ISA 220 (révisée)",
    description: "Revue objective des jugements importants par un associé qui n'appartient pas à l'équipe. Requise pour les entités cotées et pour les missions retenues par la politique du cabinet ; le rapport ne peut être daté avant la fin de la revue.",
    champs: [
      { cle: "requise", libelle: "Revue requise", type: "choix", options: [["", "—"], ["COTEE", "Oui : entité cotée"], ["POLITIQUE", "Oui : critère du cabinet (entité d'intérêt public, risque)"], ["NON", "Non"]] },
      { cle: "reviseur", libelle: "Réviseur de la qualité", type: "texte" },
      { cle: "finRevue", libelle: "Revue terminée le", type: "date" },
      { cle: "conclusion", libelle: "Conclusion du réviseur", type: "choix", options: [["", "—"], ["SANS_OBSERVATION", "Aucune question non résolue"], ["POINTS_OUVERTS", "Points restant à résoudre"]] },
    ],
    lignes: { titre: "Points soulevés par le réviseur", colonnes: [
      { cle: "point", libelle: "Point", type: "texte", largeur: "long" },
      { cle: "reponse", libelle: "Réponse de l'équipe", type: "texte", largeur: "long" },
      { cle: "resolu", libelle: "Résolu", type: "choix", options: OUI_NON },
    ] },
  },
];

export const sectionParCle = (cle: string) => SECTIONS.find((s) => s.cle === cle);

export type Constat = { gravite: "INFO" | "ATTENTION" | "BLOQUANT"; texte: string };

const jour = 86_400_000;
const d = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null);
const n = (s?: string) => { const v = Number(String(s ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) ? v : null; };
const etat = (v: ValeurSection | undefined, cle: string) => v?.etats?.[cle]?.etat;

/** Ajoute des mois à une date (au même jour, borné à la fin du mois). */
export function plusMois(date: Date, mois: number) {
  const r = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + mois, 1));
  const fin = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(date.getUTCDate(), fin));
  return r;
}

/** Points de contrôle non traités d'une section. */
function pointsEnSuspens(cfg: ConfigSection, v: ValeurSection | undefined, neutres: string[]) {
  return (cfg.groupes ?? []).flatMap((g) => g.points).filter((p) => { const e = etat(v, p.cle); return !e || neutres.includes(e); });
}

/** Constats propres à chaque section. */
export function evaluerSection(cle: CleSection, v: ValeurSection | undefined): Constat[] {
  const cfg = sectionParCle(cle)!;
  const c: Constat[] = [];
  const ch = v?.champs ?? {};
  const lignes = v?.lignes ?? [];
  switch (cle) {
    case "CONTINUITE": {
      const app = d(ch.dateApprobation), fin = d(ch.finPeriodeDirection);
      if (!app) c.push({ gravite: "ATTENTION", texte: "Renseignez la date prévue d'approbation : la période minimale de 12 mois court à compter de cette date." });
      else if (!fin) c.push({ gravite: "ATTENTION", texte: "Renseignez la fin de la période couverte par l'analyse de la direction." });
      else if (fin < plusMois(app, 12)) c.push({ gravite: "BLOQUANT", texte: `L'analyse de la direction s'arrête avant le ${plusMois(app, 12).toLocaleDateString("fr-FR", { timeZone: "UTC" })} (12 mois après l'approbation) : demander son extension.` });
      if (lignes.some((l) => l.gravite === "ELEVE") && !ch.conclusion) c.push({ gravite: "ATTENTION", texte: "Indicateurs de gravité élevée : envisager la procédure d'alerte et documenter l'évaluation renforcée." });
      if (ch.conclusion === "INCERTITUDE_MENTIONNEE") c.push({ gravite: "INFO", texte: "Rapport : section distincte « Incertitude significative liée à la continuité de l'exploitation »." });
      if (ch.conclusion === "INCERTITUDE_NON_MENTIONNEE") c.push({ gravite: "BLOQUANT", texte: "Information insuffisante en annexe : opinion avec réserve ou défavorable, sauf si l'annexe est complétée." });
      if (ch.conclusion === "PRINCIPE_INAPPROPRIE") c.push({ gravite: "BLOQUANT", texte: "Principe de continuité inapproprié : opinion défavorable si les comptes restent établis sur cette base." });
      if (ch.conclusion === "PAS_D_INCERTITUDE") c.push({ gravite: "INFO", texte: "Rapport : décrire l'évaluation de la continuité dans la rubrique consacrée à la continuité de l'exploitation." });
      break;
    }
    case "FRAUDE": {
      const entretiens = ["ENTRETIEN_DIRECTION", "ENTRETIEN_GOUVERNANCE", "ENTRETIEN_AUTRES", "DISCUSSION_EQUIPE"].filter((k) => etat(v, k) !== "PRESENT");
      if (entretiens.length) c.push({ gravite: "ATTENTION", texte: `${entretiens.length} entretien(s) ou discussion(s) à mener ou à documenter.` });
      if (ch.risqueProduits === "REFUTE" && !ch.justificationProduits?.trim()) c.push({ gravite: "BLOQUANT", texte: "La réfutation du risque présumé sur les produits doit être justifiée." });
      if (!ch.risqueProduits) c.push({ gravite: "ATTENTION", texte: "Se prononcer sur le risque présumé lié à la comptabilisation des produits." });
      if (ch.testsEcritures !== "FAIT") c.push({ gravite: "ATTENTION", texte: "Tests des écritures (contournement des contrôles par la direction) non terminés." });
      for (const l of lignes) if (l.risque?.trim() && !l.reponse?.trim()) c.push({ gravite: "BLOQUANT", texte: `Risque de fraude sans réponse d'audit : « ${l.risque.trim()} ».` });
      for (const s of v?.secondaires?.suspectees ?? []) if (s.description?.trim() && !s.communiqueLe) c.push({ gravite: "BLOQUANT", texte: `Fraude suspectée non communiquée au gouvernement d'entreprise : « ${s.description.trim()} ». Examiner aussi l'obligation de révélation au ministère public.` });
      break;
    }
    case "RISQUES": {
      for (const l of lignes) {
        const nom = [l.cycle, l.risque].filter(Boolean).join(" — ");
        if ((l.important === "OUI" || l.inherent === "ELEVE") && !l.reponse?.trim()) c.push({ gravite: "BLOQUANT", texte: `${l.important === "OUI" ? "Risque important" : "Risque inhérent élevé"} sans procédure en réponse : ${nom}.` });
        if (l.risque?.trim() && !l.inherent) c.push({ gravite: "ATTENTION", texte: `Risque inhérent non évalué : ${nom}.` });
      }
      if (!lignes.some((l) => l.risque?.trim())) c.push({ gravite: "ATTENTION", texte: "Aucun risque identifié dans la matrice." });
      break;
    }
    case "ESTIMATIONS":
      for (const l of lignes) if (l.estimation?.trim() && l.incertitude === "ELEVE" && !l.approche) c.push({ gravite: "BLOQUANT", texte: `Estimation à forte incertitude sans approche définie : ${l.estimation}.` });
      break;
    case "PARTIES_LIEES":
      for (const l of lignes) if (l.autorisee === "NON") c.push({ gravite: "ATTENTION", texte: `Convention non autorisée avec ${l.partie || "une partie liée"} : à mentionner dans le rapport spécial.` });
      break;
    case "ANALYTIQUES": {
      const seuil = n(ch.seuilPct) ?? 10;
      for (const l of lignes) {
        const a = n(l.n), b = n(l.n1);
        if (a === null || b === null || !l.poste?.trim()) continue;
        const ecart = b === 0 ? (a === 0 ? 0 : 100) : Math.abs((a - b) / b) * 100;
        if (ecart > seuil && !l.explication?.trim()) c.push({ gravite: "ATTENTION", texte: `${l.poste} : écart de ${Math.round(ecart)} % sans explication.` });
      }
      break;
    }
    case "EVENEMENTS":
      for (const l of lignes) if (l.description?.trim() && !l.type) c.push({ gravite: "ATTENTION", texte: `Qualifier l'événement « ${l.description} » (ajustement ou mention en annexe).` });
      break;
    case "AFFIRMATION": {
      const lettre = d(ch.dateLettre);
      if (!lettre) c.push({ gravite: "ATTENTION", texte: "Lettre d'affirmation non datée." });
      break;
    }
    case "RECOMMANDATIONS":
      if (lignes.some((l) => l.gravite === "SIGNIFICATIVE") && !ch.communiqueLe) c.push({ gravite: "BLOQUANT", texte: "Faiblesse significative relevée : la communiquer par écrit au gouvernement d'entreprise." });
      break;
    case "REVUE_QUALITE":
      if (ch.requise && ch.requise !== "NON") {
        if (!ch.reviseur?.trim()) c.push({ gravite: "BLOQUANT", texte: "Désigner le réviseur de la qualité de la mission." });
        if (!ch.finRevue) c.push({ gravite: "BLOQUANT", texte: "Revue de qualité non terminée : le rapport ne peut pas être daté avant sa fin." });
        if (lignes.some((l) => l.point?.trim() && l.resolu !== "OUI")) c.push({ gravite: "BLOQUANT", texte: "Des points du réviseur restent à résoudre." });
      } else if (!ch.requise) c.push({ gravite: "ATTENTION", texte: "Indiquer si une revue de qualité est requise pour cette mission." });
      break;
  }
  const suspens = pointsEnSuspens(cfg, v, cfg.etats === PRESENCE ? ["A_EVALUER"] : cfg.etats === FAIT ? ["A_FAIRE"] : []);
  if (suspens.length && cle !== "FRAUDE") c.push({ gravite: "ATTENTION", texte: `${suspens.length} point(s) de contrôle à traiter.` });
  if (cle === "FRAUDE") { const f = suspens.filter((p) => ["INCITATIONS", "OPPORTUNITES", "RATIONALISATION"].includes(p.cle)); if (f.length) c.push({ gravite: "ATTENTION", texte: `${f.length} facteur(s) de risque de fraude à évaluer.` }); }
  return c;
}

/** Obstacles à la date du rapport, tous sections confondues, avec contrôles croisés. */
export function evaluerDossier(s: Sections) {
  const parSection = SECTIONS.map((cfg) => ({ cle: cfg.cle, titre: cfg.titre, constats: evaluerSection(cfg.cle, s[cfg.cle]) }));
  const croises: Constat[] = [];
  const rapport = d(s.EVENEMENTS?.champs?.dateRapport);
  const lettre = d(s.AFFIRMATION?.champs?.dateLettre);
  const finRevue = d(s.REVUE_QUALITE?.champs?.finRevue);
  if (rapport && lettre && lettre.getTime() > rapport.getTime()) croises.push({ gravite: "BLOQUANT", texte: "La lettre d'affirmation est datée après le rapport : elle doit l'être au plus tard à sa date." });
  if (rapport && lettre && rapport.getTime() - lettre.getTime() > 30 * jour) croises.push({ gravite: "ATTENTION", texte: "La lettre d'affirmation date de plus d'un mois avant le rapport : la faire actualiser." });
  if (rapport && finRevue && finRevue.getTime() > rapport.getTime()) croises.push({ gravite: "BLOQUANT", texte: "La revue de qualité se termine après la date prévue du rapport." });
  const bloquants = parSection.reduce((t, x) => t + x.constats.filter((c) => c.gravite === "BLOQUANT").length, 0) + croises.filter((c) => c.gravite === "BLOQUANT").length;
  const commencees = SECTIONS.filter((cfg) => { const v = s[cfg.cle]; return v && (Object.keys(v.etats ?? {}).length || (v.lignes ?? []).some((l) => Object.values(l).some(Boolean)) || Object.values(v.champs ?? {}).some(Boolean)); }).length;
  return { parSection, croises, bloquants, commencees, total: SECTIONS.length, pretPourRapport: bloquants === 0 && commencees === SECTIONS.length };
}

/** Les normes révisées s'appliquent-elles à cet exercice ? (exercices ouverts à compter du 15 décembre 2026). */
export function normesRevisees(debutExercice: Date) {
  return debutExercice.getTime() >= Date.UTC(2026, 11, 15);
}

export type SoldesMasses = { capital: number; capitauxPropres: number; resultat: number; tresorerieNette: number; dettesFiscalesSociales: number; chiffreAffaires: number; emprunts: number };

/** Masses utiles à la continuité, depuis les soldes (débit positif) d'une balance SYSCOHADA. */
export function massesDepuisSoldes(soldes: { compte: string; solde: number }[]): SoldesMasses {
  const somme = (re: RegExp) => soldes.filter((s) => re.test(s.compte)).reduce((t, s) => t + s.solde, 0);
  const aCompte13 = soldes.some((s) => s.compte.startsWith("13") && Math.abs(s.solde) >= 1);
  // Résultat de gestion des classes 6, 7 et 8 (charges au débit, produits au crédit).
  const resultatGestion = -somme(/^[678]/);
  const resultat = aCompte13 ? -somme(/^13/) : resultatGestion;
  return {
    capital: -somme(/^10[1-4]/),
    capitauxPropres: Math.round(-somme(/^1[0-5]/) + (aCompte13 ? 0 : resultatGestion)),
    resultat: Math.round(resultat),
    tresorerieNette: Math.round(somme(/^5/)),
    dettesFiscalesSociales: Math.round(-somme(/^4[2-4]/)),
    chiffreAffaires: Math.round(-somme(/^70/)),
    emprunts: Math.round(-somme(/^1[67]/)),
  };
}

/** Indicateurs de continuité proposés à partir des masses de la balance. */
export function indicateursContinuite(m: SoldesMasses): Record<string, string>[] {
  const f = (x: number) => `${Math.round(x).toLocaleString("fr-FR")} FCFA`;
  const r: Record<string, string>[] = [];
  if (m.capitauxPropres < 0) r.push({ indicateur: "Capitaux propres négatifs", constat: f(m.capitauxPropres), gravite: "ELEVE" });
  else if (m.capital > 0 && m.capitauxPropres < m.capital / 2) r.push({ indicateur: "Capitaux propres inférieurs à la moitié du capital social", constat: `${f(m.capitauxPropres)} pour un capital de ${f(m.capital)} : formalités de l'Acte uniforme à vérifier`, gravite: "ELEVE" });
  if (m.resultat < 0) r.push({ indicateur: "Perte de l'exercice", constat: f(m.resultat), gravite: m.chiffreAffaires > 0 && -m.resultat > m.chiffreAffaires * 0.1 ? "ELEVE" : "MOYEN" });
  if (m.tresorerieNette < 0) r.push({ indicateur: "Trésorerie nette négative", constat: f(m.tresorerieNette), gravite: "MOYEN" });
  return r;
}

/** Postes de procédures analytiques depuis deux jeux de soldes (exercice et précédent). */
export function postesAnalytiques(n: { compte: string; solde: number }[], n1: { compte: string; solde: number }[]): Record<string, string>[] {
  const POSTES: [string, RegExp, number][] = [
    ["Chiffre d'affaires", /^70/, -1], ["Achats consommés", /^60/, 1], ["Services extérieurs", /^6[23]/, 1], ["Charges de personnel", /^66/, 1],
    ["Dotations aux amortissements et provisions", /^68|^69/, 1], ["Charges financières", /^67/, 1], ["Créances clients", /^41/, 1], ["Dettes fournisseurs", /^40/, -1],
    ["Stocks", /^3/, 1], ["Trésorerie", /^5/, 1],
  ];
  const tot = (s: { compte: string; solde: number }[], re: RegExp, signe: number) => Math.round(signe * s.filter((x) => re.test(x.compte)).reduce((t, x) => t + x.solde, 0));
  return POSTES.map(([poste, re, signe]) => ({ poste, n: String(tot(n, re, signe)), n1: String(tot(n1, re, signe)), explication: "" })).filter((p) => p.n !== "0" || p.n1 !== "0");
}

/** Texte de la lettre d'affirmation à partir des déclarations retenues. */
export function texteLettreAffirmation(o: { entite: string; cabinet: string; exercice: number; declarations: string[]; signataires: string; date: string }) {
  return [
    `${o.entite}`, "", `À l'attention de ${o.cabinet}, commissaire aux comptes`, "", `Objet : lettre d'affirmation — états financiers de l'exercice ${o.exercice}`, "",
    "Dans le cadre de votre audit des états financiers, nous vous confirmons, à notre connaissance et après avoir procédé aux vérifications que nous avons jugées nécessaires, les déclarations suivantes :", "",
    ...o.declarations.map((x) => `– ${x}.`), "",
    `Fait le ${o.date || "[date]"}.`, "", o.signataires || "[signataires]",
  ].join("\n");
}

/** Texte de la lettre de recommandations. */
export function texteLettreRecommandations(o: { entite: string; cabinet: string; exercice: number; lignes: Record<string, string>[] }) {
  const L = o.lignes.filter((l) => l.constat?.trim());
  const bloc = (titre: string, items: Record<string, string>[]) => items.length ? [titre, "", ...items.flatMap((l, i) => [`${i + 1}. ${l.constat}`, l.risque ? `   Risque : ${l.risque}` : "", l.recommandation ? `   Recommandation : ${l.recommandation}` : "", l.reponse ? `   Réponse de la direction : ${l.reponse}` : "", ""].filter((x) => x !== ""))] : [];
  return [
    `À l'attention du gouvernement d'entreprise de ${o.entite}`, "", `Objet : faiblesses du contrôle interne relevées lors de l'audit de l'exercice ${o.exercice}`, "",
    "Notre audit ne visait pas à exprimer une opinion sur l'efficacité du contrôle interne. Nous vous communiquons les faiblesses relevées au cours de nos travaux.", "",
    ...bloc("Faiblesses significatives", L.filter((l) => l.gravite === "SIGNIFICATIVE")),
    ...bloc("Autres faiblesses", L.filter((l) => l.gravite !== "SIGNIFICATIVE")),
    o.cabinet,
  ].join("\n");
}
