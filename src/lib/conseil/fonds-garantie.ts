// Dispositifs publics et régionaux de garantie des crédits aux PME (Afrique de l'Ouest), relevés le 26/12/2026 à partir de
// sources publiques citées. Ce sont des repères : conditions, quotités et frais se vérifient auprès du fonds ou de la banque,
// et beaucoup de garanties passent par une ligne déjà accordée à la banque (garantie de portefeuille).

export type FondsGarantie = { pays: string; nom: string; sigle: string; resume: string; source: string; statut?: string };
export const RELEVE_LE = "2026-12-26";

export const FONDS_GARANTIE: FondsGarantie[] = [
  { pays: "SN", sigle: "FONGIP", nom: "Fonds de garantie des investissements prioritaires", resume: "Organisme public de garantie créé en 2013 pour faciliter l'accès des PME/PMI et des porteurs de projets au financement : garantie, refinancement et accompagnement, avec des sous-fonds sectoriels (agriculture, artisanat, tourisme…).", source: "https://lequotidien.sn/financements-des-projets-le-fongip-sort-125-milliards-f/" },
  { pays: "CI", sigle: "SGPME", nom: "Société de garantie des crédits aux PME ivoiriennes", resume: "Établissement financier de cautionnement détenu par l'État, agréé par la BCEAO, créé en avril 2022 ; garantit jusqu'à 80 % des crédits bancaires, en garantie de portefeuille ou en garantie individuelle.", source: "https://forbesafrique.com/?p=40950" },
  { pays: "BF", sigle: "SOFIGIB", nom: "Société financière de garantie interbancaire du Burkina", resume: "Société de garantie à capitaux publics et privés, agréée par la Commission bancaire de l'UMOA ; gère des fonds de garantie pour la création et le développement des PME.", source: "https://www.banquemondiale.org/fr/results/2022/05/16/afw-unlocking-access-to-credit-for-underserved-borrowers-in-burkina-faso" },
  { pays: "ML", sigle: "FGSP", nom: "Fonds de garantie pour le secteur privé", resume: "Établissement financier chargé de faciliter l'accès au crédit par des mécanismes de garantie (fonds de roulement, investissements, équipements).", source: "https://fr.apanews.net/society/mali-les-fonds-de-resilience-prolonges-pour-sept-ans/" },
  { pays: "BJ", sigle: "FIGPME", nom: "Fonds d'investissement et de garantie des PME", resume: "Établissement financier créé en 2024, doté de 5 milliards de FCFA au départ, pour garantir les prêts aux PME ; agréé par la BCEAO.", source: "https://www.financialafrik.com/2026/10/26/benin-le-fonds-dinvestissement-et-de-garantie-des-pme-obtient-lagrement-de-la-bceao/", statut: "Annoncé comme opérationnel prochainement en octobre 2026 : vérifier qu'il instruit déjà des dossiers." },
  { pays: "TG", sigle: "ANPGF", nom: "Agence nationale de promotion et de garantie de financement des PME/PMI", resume: "Agence publique qui garantit les financements des PME/PMI et accompagne les promoteurs.", source: "https://www.alimenterre.org/system/files/2021-05/1253-entretien-komi-abitor-etd-pme-financement-2021.pdf" },
  { pays: "TG", sigle: "FNFI", nom: "Fonds national de la finance inclusive", resume: "Facilite l'accès des personnes exclues du système bancaire à des produits financiers adaptés (microcrédit).", source: "https://fr.allafrica.com/stories/202510080155.html" },
  { pays: "NE", sigle: "FONAP", nom: "Fonds national d'appui aux PME/PMI", resume: "Créé par décret en 2020 pour mobiliser des ressources et favoriser l'accès des PME/PMI aux financements bancaires.", source: "https://faolex.fao.org/docs/pdf/ner211493.pdf" },
  { pays: "REGION", sigle: "AGF West Africa", nom: "African Guarantee Fund West Africa (ex-Fonds GARI)", resume: "Garanties de portefeuille accordées aux banques pour leurs crédits aux PME, notamment à l'entrepreneuriat féminin : demander à la banque si elle dispose d'une ligne AGF.", source: "https://financialafrik.com/2018/05/10/le-fonds-gari-est-devenu-west-africa-et-nomme-son-nouveau-directeur-general" },
  { pays: "REGION", sigle: "FAGACE", nom: "Fonds africain de garantie et de coopération économique", resume: "Institution multilatérale créée en 1977 à Cotonou ; garanties aux banques partenaires, dont un instrument dédié aux projets portés par des femmes.", source: "https://www.financialafrik.com/2026/04/27/le-fagace-lance-wafi-un-instrument-structurant-de-garantie-pour-le-financement-des-projets-portes-par-les-femmes/" },
  { pays: "REGION", sigle: "FSA", nom: "Fonds de solidarité africain", resume: "Lignes de garantie accordées aux fonds nationaux de garantie et aux établissements de crédit pour les TPE/PME.", source: "https://www.fondsolidariteafricain.org/front/documents/2020-04-FICHE-TECHNIQUE-LIGNE-DE-GARANTIE-AUX-FONDS-NATIONAUX-DE-GARANTIE-FR.pdf" },
];

/** Dispositifs du pays, puis dispositifs régionaux. */
export function fondsPourPays(pays: string) {
  return [...FONDS_GARANTIE.filter((f) => f.pays === pays), ...FONDS_GARANTIE.filter((f) => f.pays === "REGION")];
}
