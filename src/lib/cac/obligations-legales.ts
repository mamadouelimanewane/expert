import { plusMois } from "@/lib/cac/dossier-config";

// Obligations légales du commissaire aux comptes en zone OHADA (Acte uniforme relatif au droit des sociétés
// commerciales et du GIE, révisé en 2014) : procédure d'alerte, révélation des faits délictueux, calendrier.
// Les délais repris ici sont ceux relevés dans les sources citées ; le texte de l'Acte uniforme fait foi.

export const SOURCES_ALERTE = [
  { libelle: "AUSCGIE révisé 2014 — articles 150 et suivants, alerte par le commissaire aux comptes", url: "https://loidici.biz/?p=4439" },
  { libelle: "Lextenso — Droit des sociétés en Afrique (OHADA), la procédure d'alerte", url: "https://www.labase-lextenso.fr/ouvrages/droit-des-societes-en-afrique-ohada-9782275125312/chapitre-43-procedure-d-alerte-9782275125312-702" },
];
export const SOURCES_REVELATION = [
  { libelle: "AUSCGIE révisé 2014 — mission du commissaire aux comptes (articles 713 et 716)", url: "https://loidici.biz/?p=4283" },
  { libelle: "Mémoire en ligne — révélation des faits délictueux en droit OHADA (art. 716 et 899)", url: "https://www.memoireonline.com/06/12/5982/m_Le-commissariat-aux-comptes-dans-la-societe-anonyme26.html" },
];
export const SOURCES_CALENDRIER = [
  { libelle: "Chambers — Corporate Governance : article 140 révisé de l'AUSCGIE (états financiers au CAC 45 jours avant l'AGO)", url: "https://gpg-pdf.chambers.com/view/269878733/226" },
];

export type RegimeAlerte = "SA" | "AUTRE";
export type EtapeAlerte = { cle: string; titre: string; detail: string; delaiJours?: number; courrier?: boolean };

/** Étapes de la procédure selon la forme de la société. */
export const ETAPES_ALERTE: Record<RegimeAlerte, EtapeAlerte[]> = {
  AUTRE: [
    { cle: "DEMANDE", titre: "Demande d'explications au gérant", detail: "Lettre au porteur contre récépissé ou recommandée avec avis de réception, sur les faits de nature à compromettre la continuité de l'exploitation.", courrier: true },
    { cle: "REPONSE", titre: "Réponse du gérant ou absence de réponse", detail: "Le commissaire aux comptes informe la juridiction compétente de ses démarches dès la réponse ou, à défaut, après quinze jours.", delaiJours: 15 },
    { cle: "JURIDICTION", titre: "Information de la juridiction compétente", detail: "Information des démarches entreprises.", courrier: true },
    { cle: "RAPPORT_SPECIAL", titre: "Rapport spécial", detail: "Si la continuité demeure compromise : rapport spécial, dont le commissaire peut demander la communication aux associés ou la présentation à la prochaine assemblée.", courrier: true },
    { cle: "COMMUNICATION", titre: "Communication du rapport aux associés", detail: "Sur demande du commissaire, le gérant communique le rapport spécial aux associés dans les huit jours de la réception de la demande.", delaiJours: 8 },
  ],
  SA: [
    { cle: "DEMANDE", titre: "Demande d'explications au président du conseil d'administration, au directeur général ou à l'administrateur général", detail: "Lettre au porteur contre récépissé ou recommandée avec avis de réception.", courrier: true },
    { cle: "REPONSE", titre: "Réponse des dirigeants", detail: "Si la réponse est satisfaisante, la procédure s'interrompt ; sinon elle se poursuit. Délai de réponse à vérifier dans l'article 153 révisé.", delaiJours: 15 },
    { cle: "DELIBERATION", titre: "Invitation du conseil d'administration à délibérer", detail: "Le commissaire demande que le conseil délibère sur les faits relevés ; il est convoqué à la séance.", courrier: true },
    { cle: "JURIDICTION", titre: "Information de la juridiction compétente", detail: "Information des démarches entreprises, selon le texte révisé.", courrier: true },
    { cle: "RAPPORT_SPECIAL", titre: "Rapport spécial à l'assemblée générale", detail: "Si la continuité demeure compromise, rapport spécial présenté à la prochaine assemblée générale.", courrier: true },
  ],
};

export const regimeDeForme = (forme: string | null | undefined): RegimeAlerte => (/^s\.?a\.?s?\.?u?(\s|$)|anonyme|actions simplifi/i.test((forme ?? "").trim()) ? "SA" : "AUTRE");

export type EtapeFaite = { cle: string; faiteLe: string; note?: string };

/** Étape suivante et échéance éventuelle. */
export function etatAlerte(regime: RegimeAlerte, faites: EtapeFaite[], maintenant: Date) {
  const etapes = ETAPES_ALERTE[regime];
  const faitesCles = new Set(faites.map((f) => f.cle));
  const suivante = etapes.find((e) => !faitesCles.has(e.cle)) ?? null;
  let echeance: string | null = null;
  let enRetard = false;
  if (suivante) {
    const i = etapes.indexOf(suivante);
    const precedente = i > 0 ? faites.find((f) => f.cle === etapes[i - 1].cle) : null;
    if (suivante.delaiJours && precedente) {
      const e = new Date(new Date(`${precedente.faiteLe}T00:00:00Z`).getTime() + suivante.delaiJours * 86_400_000);
      echeance = e.toISOString().slice(0, 10);
      enRetard = e.getTime() < maintenant.getTime();
    }
  }
  return { suivante, echeance, enRetard, avancement: Math.round((faitesCles.size / etapes.length) * 100) };
}

/** Modèle de lettre de demande d'explications. */
export function lettreDemandeExplications(o: { regime: RegimeAlerte; societe: string; destinataire: string; motif: string; cabinet: string; date: string }) {
  return [
    `${o.cabinet}`, "", `${o.societe}`, `À l'attention de ${o.destinataire}`, "", "Lettre au porteur contre récépissé / recommandée avec demande d'avis de réception", "",
    "Objet : procédure d'alerte — demande d'explications", "",
    "Dans le cadre de notre mission de commissaire aux comptes, nous avons relevé les faits suivants, qui nous paraissent de nature à compromettre la continuité de l'exploitation :", "",
    o.motif.trim() || "[faits relevés]", "",
    `En application de l'Acte uniforme relatif au droit des sociétés commerciales et du GIE (${o.regime === "SA" ? "article 153" : "article 150"}), nous vous prions de nous faire connaître votre analyse de la situation et, le cas échéant, les mesures envisagées, dans le délai prévu par le texte.`, "",
    `Fait le ${o.date}.`, "", "Le commissaire aux comptes",
  ].join("\n");
}

// ——— Révélation des faits délictueux ———

export const QUESTIONS_REVELATION = [
  { cle: "MISSION", libelle: "Le fait a-t-il été connu dans l'exercice de la mission de commissaire aux comptes ?" },
  { cle: "DELICTUEUX", libelle: "Le fait peut-il recevoir une qualification pénale (au vu des éléments disponibles, sans certitude requise) ?" },
  { cle: "SIGNIFICATIF", libelle: "Le fait n'est-il pas manifestement insignifiant (montant, répétition, intention) ?" },
  { cle: "REGULARISE", libelle: "Le fait a-t-il été régularisé par l'entité ? (une régularisation n'efface pas à elle seule l'obligation)" },
] as const;

/** Orientation de la décision à partir de l'analyse. Elle reste celle du commissaire aux comptes. */
export function orientationRevelation(a: Record<string, string | undefined>) {
  if (a.MISSION === "NON") return { orientation: "HORS_CHAMP", texte: "Fait connu hors de la mission : l'obligation de révélation ne s'applique pas à ce titre." };
  if (a.MISSION === "OUI" && a.DELICTUEUX === "OUI" && a.SIGNIFICATIF !== "NON") return { orientation: "REVELER", texte: "Les conditions paraissent réunies : révéler au ministère public, sans délai, par écrit, et en informer l'organe compétent selon les usages. L'abstention délibérée est pénalement sanctionnée." };
  if (a.DELICTUEUX === "NON") return { orientation: "NE_PAS_REVELER", texte: "Pas de qualification pénale envisageable : documenter l'analyse et la conclusion dans le dossier." };
  return { orientation: "A_ANALYSER", texte: "Compléter l'analyse ; en cas de doute sérieux sur le caractère délictueux, la pratique conduit à révéler." };
}

// ——— Calendrier légal ———

const jour = 86_400_000;
const iso = (x: Date) => x.toISOString().slice(0, 10);

/** Échéances légales d'un exercice : états financiers au CAC (45 jours avant l'AGO), rapports (15 jours avant), AGO (6 mois après la clôture). */
export function calendrierExercice(cloture: Date) {
  // Six mois après la clôture, borné à la fin du mois (31 décembre → 30 juin).
  const ag = plusMois(cloture, 6);
  return [
    { cle: "CLOTURE", libelle: "Clôture de l'exercice", date: iso(cloture) },
    { cle: "ETATS_AU_CAC", libelle: "Réception des états financiers et du rapport de gestion par le commissaire (45 jours avant l'AGO au plus tard)", date: iso(new Date(ag.getTime() - 45 * jour)) },
    { cle: "RAPPORTS", libelle: "Rapports du commissaire aux comptes à la disposition des associés (15 jours avant l'AGO)", date: iso(new Date(ag.getTime() - 15 * jour)) },
    { cle: "AGO", libelle: "Assemblée générale ordinaire d'approbation (6 mois après la clôture, sauf prorogation judiciaire)", date: iso(ag) },
  ];
}
