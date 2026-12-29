// Alertes « loi de finances » par dossier : chaque mesure nouvelle est croisée avec le profil des clients
// (pays, régime particulier, secteur, forme juridique, référentiel) pour ne prévenir que les dossiers concernés.
//
// Les mesures viennent de sources publiques citées et relevées à la date indiquée. Le ciblage repose sur le
// profil saisi dans Cabinet 360 : il désigne les dossiers à examiner, il ne remplace pas la lecture du texte.
// « CERTAIN » = le profil remplit la condition ; « A_VERIFIER » = indice seulement (mot du secteur, par exemple).

export type ProfilFiscal = {
  id: string;
  nom: string;
  pays: string;
  type?: string | null; // ENTREPRISE | PARTICULIER | ...
  secteur?: string | null;
  formeJuridique?: string | null;
  referentiel?: string | null; // SYSCOHADA | SYCEBNL
  fiscalRegime?: string | null;
  subjectToTva?: boolean;
  cacExterne?: string | null;
  /// Régime particulier de la fiche juridique : { nature, precision, exoneration, debut, fin }
  regimeParticulier?: { nature?: string; precision?: string; fin?: string } | null;
};

export type Ciblage = { niveau: "CERTAIN" | "A_VERIFIER"; motif: string } | null;

export type MesureLoiFinances = {
  id: string;
  pays: "SN" | "CI";
  texte: string;
  titre: string;
  resume: string;
  /// Échéance attachée à la mesure (AAAA-MM-JJ), s'il y en a une
  echeance?: string;
  action: string;
  sources: { libelle: string; url: string }[];
  releveLe: string;
  /// Lien vers l'écran de Cabinet 360 qui aide à traiter la mesure
  ecran?: string;
  cibler: (p: ProfilFiscal) => Ciblage;
};

const norm = (s?: string | null) => (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const contient = (s: string | null | undefined, motifs: RegExp) => motifs.test(norm(s));

/** Forme juridique soumise d'office au commissariat aux comptes (SA) ou CAC déjà désigné. */
export function soumisCertification(p: Pick<ProfilFiscal, "formeJuridique" | "cacExterne">): boolean {
  const f = norm(p.formeJuridique);
  return /^s\.?a\.?(\s|$)|societe anonyme/.test(f) || Boolean(p.cacExterne && p.cacExterne.trim());
}

export const MESURES_LOI_FINANCES: MesureLoiFinances[] = [
  {
    id: "SN-EFE-2026",
    pays: "SN",
    texte: "Loi n° 2026-01 du 7 janvier 2026 (seconde loi de finances rectificative pour 2025)",
    titre: "Statut d'entreprise franche d'exportation : fin de la prorogation au 31 décembre 2026",
    resume: "Le bénéfice du statut d'entreprise franche d'exportation (EFE) a été prorogé jusqu'au 31 décembre 2026. Au-delà, le dossier doit savoir sous quel régime il sera imposé.",
    echeance: "2026-12-31",
    action: "Vérifier si un nouveau texte prolonge le statut ; à défaut, chiffrer l'impôt et la TVA de droit commun dès le 1er janvier 2027 et en informer le dirigeant.",
    sources: [{ libelle: "Deloitte Société d'Avocats — Sénégal : principales réformes 2025-2026", url: "https://blog.avocats.deloitte.fr/senegal-les-principales-reformes-de-2025-2026/" }],
    releveLe: "2026-12-29",
    ecran: "/strategy/zone-franche",
    cibler: (p) => {
      if (p.pays !== "SN") return null;
      const r = p.regimeParticulier;
      if (r && (contient(r.nature, /\befe\b|franche|export/) || contient(r.precision, /\befe\b|entreprise franche/))) return { niveau: "CERTAIN", motif: `Régime particulier déclaré : ${r.nature || r.precision}` };
      if (contient(p.secteur, /export|zone franche/)) return { niveau: "A_VERIFIER", motif: `Secteur « ${p.secteur} » : vérifier si le dossier a le statut EFE.` };
      return null;
    },
  },
  {
    id: "CI-TVA-ALIMENTS-BETAIL-2026",
    pays: "CI",
    texte: "Annexe fiscale à la loi de finances n° 2025-987 du 19 décembre 2025, article 6",
    titre: "Fin de l'exonération de TVA sur les aliments pour bétail et volailles",
    resume: "L'acquisition des aliments pour bétail et animaux de basse-cour, ainsi que des intrants et emballages servant à les fabriquer, est désormais soumise à la TVA.",
    action: "Pour un fabricant ou un revendeur : facturer la TVA, mettre à jour les prix et la déclaration. Pour un éleveur : intégrer la TVA dans les coûts et vérifier son droit à déduction.",
    sources: [
      { libelle: "Koaci — Annexe fiscale 2026, éclairage sur les nouvelles règles", url: "https://www.koaci.com/article/2026/01/15/cote-divoire/economie/cote-divoire-annexe-fiscale-2026-eclairage-sur-les-nouvelles-regles-qui-vont-impacter-les-entreprises-ivoiriennes_193630.html" },
      { libelle: "Deloitte Société d'Avocats — Côte d'Ivoire : loi de finances pour 2026", url: "https://blog.avocats.deloitte.fr/cote-divoire-les-principales-mesures-de-la-loi-de-finances-pour-2026/" },
    ],
    releveLe: "2026-12-29",
    ecran: "/fiscalite/declaration-tva",
    cibler: (p) => {
      if (p.pays !== "CI") return null;
      if (contient(p.secteur, /provende|aliment.{0,20}(betail|volaille|animaux)|nutrition animale/)) return { niveau: "CERTAIN", motif: `Secteur « ${p.secteur} »` };
      if (contient(p.secteur, /elevage|avicult|volaille|betail|porcin|ferme/)) return { niveau: "A_VERIFIER", motif: `Secteur « ${p.secteur} » : achats d'aliments désormais taxés.` };
      return null;
    },
  },
  {
    id: "CI-PLATEFORMES-ETRANGERES-2026",
    pays: "CI",
    texte: "Annexe fiscale à la loi de finances n° 2025-987 du 19 décembre 2025, article 33",
    titre: "Impôt sur les bénéfices des plateformes de commerce en ligne établies à l'étranger",
    resume: "Les plateformes sans installation en Côte d'Ivoire qui y réalisent à distance au moins 50 millions de FCFA de chiffre d'affaires sont imposées à 30 % d'un bénéfice fixé forfaitairement à 10 % de ce chiffre d'affaires.",
    action: "Si le client représente ou héberge une plateforme étrangère, vérifier le seuil et l'immatriculation ; s'il vend par une plateforme étrangère, anticiper la répercussion sur ses commissions.",
    sources: [
      { libelle: "Deloitte Société d'Avocats — Côte d'Ivoire : loi de finances pour 2026", url: "https://blog.avocats.deloitte.fr/cote-divoire-les-principales-mesures-de-la-loi-de-finances-pour-2026/" },
      { libelle: "AIP — Hili Conseil présente l'annexe fiscale 2026", url: "https://www.aip.ci/cote-divoire-aip-le-cabinet-hili-conseil-presente-au-secteur-prive-les-principales-mesures-de-lannexe-fiscale-2026/" },
    ],
    releveLe: "2026-12-29",
    cibler: (p) => {
      if (p.pays !== "CI") return null;
      if (contient(p.secteur, /plateforme|e-?commerce|marketplace|vente en ligne|numerique|digital/)) return { niveau: "A_VERIFIER", motif: `Secteur « ${p.secteur} » : vérifier le lien avec une plateforme étrangère.` };
      return null;
    },
  },
  {
    id: "CI-BENEFICIAIRES-EFFECTIFS-2026",
    pays: "CI",
    texte: "Loi de finances pour 2026 (Côte d'Ivoire)",
    titre: "Déclaration annuelle des bénéficiaires effectifs jointe aux états financiers",
    resume: "Une déclaration à jour de l'identité des bénéficiaires effectifs doit désormais accompagner chaque année le dépôt des états financiers.",
    action: "Recueillir l'identité des bénéficiaires effectifs (associés, détention, contrôle) et la joindre au dépôt de la liasse.",
    sources: [{ libelle: "CMS — Lois de finances 2026 en Afrique de l'Ouest et centrale", url: "https://cms.law/fr/fra/legal-updates/lois-de-finances-2026-en-afrique-de-l-ouest-et-centrale" }],
    releveLe: "2026-12-29",
    ecran: "/clients",
    cibler: (p) => {
      if (p.pays !== "CI" || p.type === "PARTICULIER") return null;
      return { niveau: "A_VERIFIER", motif: "Personne morale en Côte d'Ivoire : vérifier le périmètre exact dans le texte." };
    },
  },
  {
    id: "CI-EBNL-DEPOT-2026",
    pays: "CI",
    texte: "Annexe fiscale à la loi de finances pour 2026 (Côte d'Ivoire)",
    titre: "Entités à but non lucratif : dépôt numérique des états financiers au 30 mai",
    resume: "Les entités à but non lucratif dont les ressources annuelles atteignent 50 millions de FCFA déposent leurs états financiers par voie numérique, au plus tard le 30 mai de chaque année.",
    echeance: "2027-05-30",
    action: "Vérifier le montant des ressources de l'exercice et préparer le dépôt numérique dans le délai.",
    sources: [{ libelle: "Deloitte Société d'Avocats — Côte d'Ivoire : loi de finances pour 2026", url: "https://blog.avocats.deloitte.fr/cote-divoire-les-principales-mesures-de-la-loi-de-finances-pour-2026/" }],
    releveLe: "2026-12-29",
    cibler: (p) => {
      if (p.pays !== "CI") return null;
      if (norm(p.referentiel) === "sycebnl") return { niveau: "A_VERIFIER", motif: "Dossier tenu en SYCEBNL : vérifier le seuil de ressources." };
      return null;
    },
  },
  {
    id: "CI-VISA-ETATS-FINANCIERS",
    pays: "CI",
    texte: "Annexe fiscale à la loi de finances pour 2016, article 24, et pratique de dépôt e-liasse",
    titre: "Visa des états financiers par un expert-comptable inscrit à l'Ordre",
    resume: "Les sociétés qui ne sont pas soumises à la certification d'un commissaire aux comptes doivent faire viser leurs états financiers par un expert-comptable inscrit à l'Ordre avant leur dépôt.",
    action: "Ouvrir la mission de visa de l'exercice, dérouler le programme de contrôles et émettre l'attestation avant le dépôt.",
    sources: [
      { libelle: "CMS — Côte d'Ivoire : annexe fiscale 2016", url: "https://cms.law/fr/fra/legal-updates/cote-d-ivoire-principales-dispositions-de-l-annexe-fiscale-de-la-loi-de-finances-pour-2016" },
      { libelle: "Deloitte Société d'Avocats — Côte d'Ivoire : brèves fiscales", url: "https://blog.avocats.deloitte.fr/cote-divoire-breves-fiscales/" },
    ],
    releveLe: "2026-12-29",
    ecran: "/fiscalite/visa-etats-financiers",
    cibler: (p) => {
      if (p.pays !== "CI" || p.type === "PARTICULIER" || norm(p.referentiel) === "sycebnl") return null;
      if (soumisCertification(p)) return null;
      if (p.fiscalRegime === "REEL_NORMAL") return { niveau: "CERTAIN", motif: "Régime réel normal, pas de commissaire aux comptes renseigné." };
      return { niveau: "A_VERIFIER", motif: "Pas de commissaire aux comptes renseigné : vérifier le régime d'imposition." };
    },
  },
  {
    id: "SN-CODE-INVESTISSEMENTS-2025",
    pays: "SN",
    texte: "Loi n° 2025-16 du 27 septembre 2025 portant Code des investissements",
    titre: "Nouveau Code des investissements : agrément et avantages en phase d'investissement",
    resume: "Le nouveau Code remplace celui de 2004. Pendant la phase d'investissement, la TVA sur les acquisitions locales est suspendue ; en phase d'exploitation, l'investisseur peut bénéficier d'un crédit d'impôt.",
    action: "Pour un client qui prépare un investissement, faire le questionnaire d'éligibilité et préparer la demande d'agrément avant les acquisitions.",
    sources: [
      { libelle: "Deloitte Société d'Avocats — Sénégal : principales réformes 2025-2026", url: "https://blog.avocats.deloitte.fr/senegal-les-principales-reformes-de-2025-2026/" },
      { libelle: "Le Soleil via AllAfrica — Ce qui change", url: "https://fr.allafrica.com/stories/202509150494.html" },
    ],
    releveLe: "2026-12-29",
    ecran: "/fiscalite/code-investissements",
    cibler: (p) => {
      if (p.pays !== "SN" || p.type === "PARTICULIER" || norm(p.referentiel) === "sycebnl") return null;
      if (contient(p.secteur, /negoce|revente|import.?export|commerce general/)) return null;
      if (contient(p.secteur, /industri|agro|transform|tourism|hotel|sante|clinique|education|energie|logistique|btp|immobilier|pharma|peche|agricult|numerique/)) return { niveau: "A_VERIFIER", motif: `Secteur « ${p.secteur} » : intéressant si un investissement est prévu.` };
      return null;
    },
  },
];

export type AlerteDossier = {
  mesureId: string;
  clientId: string;
  client: string;
  niveau: "CERTAIN" | "A_VERIFIER";
  motif: string;
};

/** Croise toutes les mesures avec tous les profils. */
export function alertesPourPortefeuille(profils: ProfilFiscal[], mesures = MESURES_LOI_FINANCES): AlerteDossier[] {
  const res: AlerteDossier[] = [];
  for (const m of mesures) for (const p of profils) {
    const c = m.cibler(p);
    if (c) res.push({ mesureId: m.id, clientId: p.id, client: p.nom, niveau: c.niveau, motif: c.motif });
  }
  return res;
}

/** Jours restants avant l'échéance d'une mesure (négatif si dépassée), null sans échéance. */
export function joursAvantEcheance(m: Pick<MesureLoiFinances, "echeance">, maintenant: Date): number | null {
  if (!m.echeance) return null;
  const fin = Date.UTC(+m.echeance.slice(0, 4), +m.echeance.slice(5, 7) - 1, +m.echeance.slice(8, 10));
  const auj = Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate());
  return Math.round((fin - auj) / 86_400_000);
}
