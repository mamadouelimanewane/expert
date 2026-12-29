// Système de gestion de la qualité du cabinet (ISQM 1) : huit composantes, risques et réponses, surveillance,
// déficiences et évaluation annuelle. Les objectifs listés résument la norme ; le cabinet adapte risques et
// réponses à sa taille et à ses missions.

export const SOURCES_QUALITE = [
  { libelle: "IFAC — ISQM 1, gestion de la qualité par les cabinets (texte français)", url: "https://www.ifac.org/system/files/publications/files/ISQM-1_FR.pdf" },
  { libelle: "IFAC — Guide de première mise en œuvre de l'ISQM 1", url: "https://www.ifac.org/system/files/publications/files/ISQM-1-First-Time-Implementation-Guide_FR_Secure.pdf" },
  { libelle: "OHADA — Manuel d'assurance qualité", url: "https://www.ohada.org/wp-content/uploads/2020/10/OHADA-Manuel-Système-Assurance-Qualité-Partie-1-et-2.docx" },
];

export type CleComposante = "EVALUATION_RISQUES" | "GOUVERNANCE" | "DEONTOLOGIE" | "ACCEPTATION" | "REALISATION" | "RESSOURCES" | "INFORMATION" | "SURVEILLANCE";

export const COMPOSANTES: { cle: CleComposante; titre: string; objectifs: string[] }[] = [
  { cle: "EVALUATION_RISQUES", titre: "Processus d'évaluation des risques du cabinet", objectifs: ["Fixer les objectifs qualité, identifier et évaluer les risques qui menacent leur atteinte, concevoir les réponses."] },
  { cle: "GOUVERNANCE", titre: "Gouvernance et leadership", objectifs: ["Culture fondée sur la qualité et l'intérêt public.", "Responsabilité ultime de la qualité confiée à la direction du cabinet.", "Décisions stratégiques et ressources compatibles avec la qualité."] },
  { cle: "DEONTOLOGIE", titre: "Règles de déontologie pertinentes", objectifs: ["Respect des règles d'éthique et d'indépendance par le cabinet et son personnel.", "Identification et traitement des menaces pour l'indépendance."] },
  { cle: "ACCEPTATION", titre: "Acceptation et maintien des relations clients et des missions", objectifs: ["Décisions d'acceptation fondées sur une information suffisante (intégrité du client, compétence, ressources).", "Priorités financières ou opérationnelles qui ne compromettent pas ces décisions."] },
  { cle: "REALISATION", titre: "Réalisation des missions", objectifs: ["Encadrement, supervision et revue adaptés.", "Esprit critique et consultations sur les questions difficiles.", "Résolution des divergences d'opinions ; documentation constituée et archivée à temps."] },
  { cle: "RESSOURCES", titre: "Ressources", objectifs: ["Personnel compétent recruté, formé et évalué.", "Outils technologiques et ressources intellectuelles appropriés et maîtrisés.", "Prestataires externes choisis et suivis."] },
  { cle: "INFORMATION", titre: "Information et communication", objectifs: ["Système d'information qui soutient le système de gestion de la qualité.", "Communication interne et externe (régulateur, ordre, clients) sur la qualité."] },
  { cle: "SURVEILLANCE", titre: "Processus de surveillance et de correction", objectifs: ["Activités de surveillance (inspection de missions terminées, revues continues).", "Évaluation des constats, identification des déficiences et de leurs causes profondes, mesures correctrices."] },
];

export type RisqueQualite = { id: string; risque: string; gravite: "FAIBLE" | "MOYEN" | "ELEVE"; reponse: string; responsable: string; etat: "A_METTRE_EN_PLACE" | "EN_PLACE" | "A_REVOIR" };
export type ActiviteSurveillance = { id: string; type: "INSPECTION_MISSION" | "REVUE_CONTINUE" | "INSPECTION_EXTERNE"; objet: string; date: string; constat: string };
export type Deficience = { id: string; composante: CleComposante | ""; constat: string; causeRacine: string; gravite: "DEFICIENCE" | "GRAVE" | "GRAVE_GENERALISEE"; mesure: string; echeance: string; statut: "OUVERTE" | "EN_COURS" | "CORRIGEE" };

export const CONCLUSIONS_EVALUATION: [string, string][] = [
  ["", "—"],
  ["ASSURANCE_RAISONNABLE", "Le système fournit une assurance raisonnable que ses objectifs sont atteints"],
  ["SAUF_DEFICIENCES", "Assurance raisonnable, sauf en ce qui concerne des déficiences graves dont l'effet n'est pas généralisé"],
  ["PAS_ASSURANCE", "Le système ne fournit pas l'assurance raisonnable que ses objectifs sont atteints"],
];

export type EtatQualite = {
  composantes: Partial<Record<CleComposante, { responsable?: string; risques?: RisqueQualite[] }>>;
  surveillance: ActiviteSurveillance[];
  deficiences: Deficience[];
  evaluation: { conclusion?: string; date?: string; evaluateur?: string; commentaire?: string };
};

/** Constats sur l'état du système pour l'année. */
export function evaluerSystemeQualite(e: EtatQualite, maintenant: Date) {
  const constats: { gravite: "INFO" | "ATTENTION" | "BLOQUANT"; texte: string }[] = [];
  const sansRisque = COMPOSANTES.filter((c) => !(e.composantes[c.cle]?.risques ?? []).some((r) => r.risque.trim()));
  if (sansRisque.length) constats.push({ gravite: "ATTENTION", texte: `${sansRisque.length} composante(s) sans risque qualité documenté : ${sansRisque.map((c) => c.titre).join(" ; ")}.` });
  const sansReponse = COMPOSANTES.flatMap((c) => (e.composantes[c.cle]?.risques ?? []).filter((r) => r.risque.trim() && !r.reponse.trim()).map((r) => `${c.titre} : ${r.risque}`));
  for (const s of sansReponse) constats.push({ gravite: "BLOQUANT", texte: `Risque sans réponse — ${s}.` });
  if (!e.composantes.GOUVERNANCE?.responsable?.trim()) constats.push({ gravite: "BLOQUANT", texte: "Désigner la personne qui assume la responsabilité ultime du système de gestion de la qualité." });
  if (!e.surveillance.some((s) => s.type === "INSPECTION_MISSION")) constats.push({ gravite: "ATTENTION", texte: "Aucune inspection de mission terminée n'est enregistrée pour l'année." });
  for (const d of e.deficiences) {
    if (d.statut === "CORRIGEE") continue;
    if ((d.gravite === "GRAVE" || d.gravite === "GRAVE_GENERALISEE") && !d.mesure.trim()) constats.push({ gravite: "BLOQUANT", texte: `Déficience grave sans mesure correctrice : ${d.constat}.` });
    if (!d.causeRacine.trim()) constats.push({ gravite: "ATTENTION", texte: `Cause profonde non analysée : ${d.constat}.` });
    if (d.echeance && new Date(`${d.echeance}T00:00:00Z`) < maintenant) constats.push({ gravite: "ATTENTION", texte: `Mesure correctrice en retard : ${d.constat}.` });
  }
  const graves = e.deficiences.filter((d) => d.statut !== "CORRIGEE" && d.gravite !== "DEFICIENCE");
  const conclusion = e.evaluation.conclusion;
  if (conclusion === "ASSURANCE_RAISONNABLE" && graves.length) constats.push({ gravite: "BLOQUANT", texte: "Conclusion « assurance raisonnable » incompatible avec des déficiences graves non corrigées." });
  if (conclusion === "SAUF_DEFICIENCES" && graves.some((d) => d.gravite === "GRAVE_GENERALISEE")) constats.push({ gravite: "BLOQUANT", texte: "Une déficience grave à effet généralisé conduit à conclure que le système ne fournit pas l'assurance raisonnable." });
  if (!conclusion) constats.push({ gravite: "INFO", texte: "Évaluation annuelle du système à conclure (au moins une fois par an, par la personne responsable)." });
  const risques = COMPOSANTES.flatMap((c) => e.composantes[c.cle]?.risques ?? []).filter((r) => r.risque.trim());
  return {
    constats,
    synthese: {
      risques: risques.length,
      reponsesEnPlace: risques.filter((r) => r.etat === "EN_PLACE").length,
      inspections: e.surveillance.filter((s) => s.type === "INSPECTION_MISSION").length,
      deficiencesOuvertes: e.deficiences.filter((d) => d.statut !== "CORRIGEE").length,
      graves: graves.length,
    },
  };
}

/** Risques de départ proposés pour une composante (le cabinet les adapte). */
export const RISQUES_PROPOSES: Partial<Record<CleComposante, string[]>> = {
  DEONTOLOGIE: ["Déclarations d'indépendance non renouvelées chaque année", "Services non-audit rendus à un client audité sans analyse des menaces"],
  ACCEPTATION: ["Mandat accepté sans vérification de l'intégrité des dirigeants (KYC)", "Mission acceptée sans ressources suffisantes à la période de pointe"],
  REALISATION: ["Dossiers non revus par l'associé avant la signature du rapport", "Dossier de travail archivé hors délai"],
  RESSOURCES: ["Formation continue des collaborateurs non suivie", "Outils d'analyse de données utilisés sans validation"],
  SURVEILLANCE: ["Aucune mission terminée inspectée dans l'année"],
};
