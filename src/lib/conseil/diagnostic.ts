// Diagnostic d'entreprise et audit social : questionnaire structuré, score par domaine, recommandations proposées.
// Les recommandations sont des pistes de travail à valider avec le dirigeant.

export type Question = { cle: string; texte: string; reco: string; poids?: number; critique?: boolean };
export type Domaine = { cle: string; libelle: string; questions: Question[] };
export type Reponse = "OUI" | "PARTIEL" | "NON" | "NA";

export const DIAGNOSTIC_GENERAL: Domaine[] = [
  { cle: "FINANCE", libelle: "Finance et trésorerie", questions: [
    { cle: "F1", texte: "Un budget annuel est établi et suivi chaque mois.", reco: "Mettre en place un budget annuel et un suivi mensuel budget / réel." },
    { cle: "F2", texte: "Une prévision de trésorerie à 3 mois au moins est tenue à jour.", reco: "Tenir une prévision de trésorerie glissante à 13 semaines.", critique: true },
    { cle: "F3", texte: "Les comptes sont arrêtés et disponibles dans les 3 mois suivant la clôture.", reco: "Réduire le délai de production des comptes (clôtures mensuelles, calendrier)." },
    { cle: "F4", texte: "Les créances clients de plus de 90 jours sont relancées selon une procédure écrite.", reco: "Formaliser une procédure de relance et de recouvrement." },
    { cle: "F5", texte: "Les marges par produit ou activité sont connues.", reco: "Mettre en place une comptabilité analytique simple par activité." },
  ] },
  { cle: "ORGANISATION", libelle: "Organisation et gouvernance", questions: [
    { cle: "O1", texte: "Les délégations de pouvoir et de signature sont écrites.", reco: "Rédiger une matrice des délégations de pouvoir et de signature." },
    { cle: "O2", texte: "Les tâches incompatibles (commande, paiement, comptabilisation) sont séparées.", reco: "Revoir la répartition des tâches pour séparer les fonctions incompatibles.", critique: true },
    { cle: "O3", texte: "Les assemblées et conseils se tiennent dans les délais légaux, avec procès-verbaux.", reco: "Régulariser la tenue des organes sociaux et le registre des procès-verbaux." },
    { cle: "O4", texte: "Un tableau de bord est revu régulièrement par la direction.", reco: "Construire un tableau de bord mensuel de 8 à 10 indicateurs." },
  ] },
  { cle: "COMMERCIAL", libelle: "Commercial et clients", questions: [
    { cle: "C1", texte: "Aucun client ne représente plus de 30 % du chiffre d'affaires.", reco: "Réduire la dépendance au premier client (diversification commerciale)." },
    { cle: "C2", texte: "Les prix sont revus au moins une fois par an au regard des coûts.", reco: "Revoir la politique de prix à partir du coût de revient et du point mort." },
    { cle: "C3", texte: "Les contrats et conditions générales de vente sont écrits.", reco: "Formaliser les conditions générales de vente et les contrats clients." },
  ] },
  { cle: "CONFORMITE", libelle: "Conformité fiscale et sociale", questions: [
    { cle: "R1", texte: "Les déclarations fiscales et sociales sont déposées à l'échéance.", reco: "Mettre en place un calendrier des obligations et un registre des dépôts.", critique: true },
    { cle: "R2", texte: "Aucun redressement ou contentieux significatif n'est en cours.", reco: "Faire un point sur les risques fiscaux et préparer un éventuel contrôle." },
    { cle: "R3", texte: "La facturation respecte les obligations de facture normalisée ou électronique du pays.", reco: "Mettre la facturation en conformité avec le dispositif national." },
  ] },
  { cle: "SI", libelle: "Système d'information", questions: [
    { cle: "S1", texte: "La comptabilité et la facturation sont tenues sur un logiciel, avec sauvegardes hors site.", reco: "Sécuriser les données : sauvegardes externalisées et tests de restauration.", critique: true },
    { cle: "S2", texte: "Les accès aux logiciels sont nominatifs et revus.", reco: "Mettre en place des accès nominatifs et une revue périodique des droits." },
    { cle: "S3", texte: "Les outils de gestion couvrent les besoins (stocks, ventes, paie) sans ressaisies.", reco: "Étudier le choix d'un logiciel de gestion intégré." },
  ] },
];

export const AUDIT_SOCIAL: Domaine[] = [
  { cle: "CONTRATS", libelle: "Contrats et embauche", questions: [
    { cle: "A1", texte: "Chaque salarié a un contrat écrit, signé et conforme au code du travail.", reco: "Régulariser les contrats manquants ou non conformes.", critique: true },
    { cle: "A2", texte: "Les contrats à durée déterminée respectent les durées et renouvellements autorisés.", reco: "Contrôler les CDD : durée, motif, renouvellements ; requalifier si nécessaire.", critique: true },
    { cle: "A3", texte: "Les embauches sont déclarées aux services de l'emploi et à la caisse sociale.", reco: "Déclarer les embauches non déclarées et vérifier les immatriculations." },
  ] },
  { cle: "REGISTRES", libelle: "Registres et affichages", questions: [
    { cle: "B1", texte: "Le registre de l'employeur est tenu à jour.", reco: "Mettre à jour le registre de l'employeur." },
    { cle: "B2", texte: "Le règlement intérieur est établi et déposé lorsque l'effectif l'exige.", reco: "Établir ou mettre à jour le règlement intérieur." },
  ] },
  { cle: "PAIE", libelle: "Paie et déclarations sociales", questions: [
    { cle: "P1", texte: "Les salaires respectent le minimum légal et la convention collective applicable.", reco: "Vérifier les classifications et les minima conventionnels.", critique: true },
    { cle: "P2", texte: "Les cotisations sociales sont déclarées et payées à l'échéance.", reco: "Régulariser les déclarations et paiements sociaux en retard.", critique: true },
    { cle: "P3", texte: "Les heures supplémentaires sont décomptées et majorées.", reco: "Mettre en place un décompte des heures et leur majoration." },
    { cle: "P4", texte: "Les congés payés sont suivis et provisionnés.", reco: "Suivre les droits à congés et les provisionner en fin d'exercice." },
  ] },
  { cle: "SANTE", libelle: "Santé, sécurité et relations sociales", questions: [
    { cle: "H1", texte: "Les visites médicales obligatoires sont réalisées.", reco: "Organiser les visites médicales avec le service de santé au travail." },
    { cle: "H2", texte: "Les délégués du personnel sont élus lorsque l'effectif l'exige.", reco: "Organiser l'élection des délégués du personnel." },
    { cle: "H3", texte: "Aucun litige prud'homal significatif n'est en cours.", reco: "Évaluer les litiges en cours et les provisionner si nécessaire." },
  ] },
];

const VALEUR: Record<Reponse, number | null> = { OUI: 1, PARTIEL: 0.5, NON: 0, NA: null };

export function scorer(domaines: Domaine[], reponses: Record<string, { reponse: Reponse; commentaire?: string }>) {
  const parDomaine = domaines.map((d) => {
    const notes = d.questions.map((q) => ({ q, v: VALEUR[reponses[q.cle]?.reponse ?? "NA"] })).filter((x) => x.v !== null) as { q: Question; v: number }[];
    const score = notes.length ? Math.round((notes.reduce((s, x) => s + x.v, 0) / notes.length) * 100) : null;
    return { cle: d.cle, libelle: d.libelle, score, repondues: notes.length, total: d.questions.length };
  });
  const scores = parDomaine.filter((d) => d.score !== null).map((d) => d.score as number);
  const recommandations = domaines.flatMap((d) => d.questions.filter((q) => ["NON", "PARTIEL"].includes(reponses[q.cle]?.reponse ?? "")).map((q) => ({
    domaine: d.libelle, question: q.cle, constat: `${q.texte.replace(/\.$/, "")} : ${reponses[q.cle].reponse === "NON" ? "non" : "partiellement"}.${reponses[q.cle].commentaire ? ` ${reponses[q.cle].commentaire}` : ""}`,
    recommandation: q.reco, priorite: (q.critique && reponses[q.cle].reponse === "NON" ? "HAUTE" : reponses[q.cle].reponse === "NON" ? "MOYENNE" : "BASSE") as "HAUTE" | "MOYENNE" | "BASSE",
  }))).sort((a, b) => ["HAUTE", "MOYENNE", "BASSE"].indexOf(a.priorite) - ["HAUTE", "MOYENNE", "BASSE"].indexOf(b.priorite));
  return { parDomaine, global: scores.length ? Math.round(scores.reduce((s, x) => s + x, 0) / scores.length) : null, recommandations };
}

export function rapportDiagnostic(o: { titre: string; client: string; cabinet: string; resultat: ReturnType<typeof scorer>; synthese: string; date: Date }) {
  return [
    `${o.titre} — ${o.client}`, `${o.cabinet}, le ${o.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`, "",
    o.synthese ? `Synthèse\n${o.synthese}\n` : "",
    `Score global : ${o.resultat.global ?? "—"} / 100`, ...o.resultat.parDomaine.map((d) => `– ${d.libelle} : ${d.score ?? "non évalué"}${d.score !== null ? " / 100" : ""}`), "",
    "Plan d'actions proposé", ...o.resultat.recommandations.map((r, i) => `${i + 1}. [${r.priorite === "HAUTE" ? "Priorité haute" : r.priorite === "MOYENNE" ? "Priorité moyenne" : "Priorité basse"}] ${r.recommandation}\n   Constat : ${r.constat}`), "",
    "Ce diagnostic repose sur les réponses du dirigeant et les documents consultés ; il ne constitue pas un audit.",
  ].join("\n");
}
