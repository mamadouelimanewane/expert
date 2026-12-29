// « Où déposer ce dossier ? » — catalogue de guichets de financement (banques, lignes, garanties, fonds propres,
// accompagnement) et correspondance avec le profil d'un client.
//
// Chaque guichet cite sa source publique et la date du relevé. Les conditions d'accès (seuils, quotités, frais,
// secteurs) ne sont pas inventées : seules celles publiées sont reprises, le reste se vérifie auprès du guichet.
// La correspondance propose un ordre d'examen ; elle ne garantit aucune éligibilité.

import { FONDS_GARANTIE, RELEVE_LE as RELEVE_GARANTIES } from "@/lib/conseil/fonds-garantie";

export type NatureGuichet = "BANQUE" | "GARANTIE" | "LIGNE" | "FONDS_PROPRES" | "SUBVENTION" | "AFFACTURAGE" | "CREDIT_BAIL" | "ACCOMPAGNEMENT" | "BOURSE";
export type Besoin = "INVESTISSEMENT" | "BFR" | "CREANCES" | "FONDS_PROPRES" | "COMMERCE_INTERNATIONAL" | "STRUCTURATION";

export type Guichet = {
  code: string;
  nom: string;
  organisme: string;
  /// Codes pays (SN, CI…) ou REGION pour toute l'UEMOA
  pays: string[];
  nature: NatureGuichet;
  besoins: Besoin[];
  /// Public prioritaire publié par le guichet
  cible?: { femmes?: boolean; startups?: boolean; pme?: boolean };
  resume: string;
  /// Comment y accéder concrètement (souvent : par la banque partenaire)
  acces: string;
  source: string;
  releveLe: string;
  statut?: string;
};

const R = "2026-12-29";

const AUTRES: Guichet[] = [
  {
    code: "BIDC-BNDE-2026", nom: "Ligne de crédit PME BIDC – BNDE", organisme: "BNDE (ressources de la BIDC)", pays: ["SN"], nature: "LIGNE",
    besoins: ["INVESTISSEMENT", "BFR"], cible: { pme: true },
    resume: "Ligne de crédit de 20 milliards de FCFA accordée par la Banque d'investissement et de développement de la CEDEAO à la BNDE, réservée au financement des PME au Sénégal.",
    acces: "Dossier de crédit déposé à la BNDE, en précisant qu'il vise la ligne BIDC.",
    source: "https://www.financialafrik.com/2026/05/05/la-bidc-et-la-bnde-signent-une-nouvelle-ligne-de-credit-de-20-milliards-de-fcfa-pour-renforcer-le-financement-des-pme-au-senegal/", releveLe: R,
  },
  {
    code: "FONSIS-KFW-2026", nom: "Programme Fonsis – KfW (fonds d'investissement locaux)", organisme: "Fonsis, avec la KfW", pays: ["SN"], nature: "FONDS_PROPRES",
    besoins: ["FONDS_PROPRES"], cible: { femmes: true, startups: true, pme: true },
    resume: "Programme de 8,5 milliards de FCFA, financé par l'Allemagne, qui renforce les fonds d'investissement locaux pour soutenir les PME, les start-ups innovantes et l'entrepreneuriat féminin. L'entreprise est financée indirectement, par ces fonds.",
    acces: "Approcher les fonds d'investissement locaux soutenus par le programme, avec un dossier investisseur.",
    source: "https://lesoleil.sn/actualites/economie/85-milliards-fcfa-du-fonsis-et-de-la-kfw-pour-propulser-les-pme-et-lentrepreneuriat-feminin/", releveLe: R,
  },
  {
    code: "FONSIS-VEHICULES", nom: "Véhicules d'investissement du Fonsis (Teranga Capital, WE! Fund, Fonds islamique de relance, Oyass Capital)", organisme: "Fonsis", pays: ["SN"], nature: "FONDS_PROPRES",
    besoins: ["FONDS_PROPRES"], cible: { femmes: true, pme: true },
    resume: "Quatre véhicules pour environ 86 milliards de FCFA : Teranga Capital pour les PME locales, WE! Fund pour l'autonomisation économique des femmes, le Fonds islamique de relance pour les entreprises à fort potentiel, Oyass Capital pour les champions nationaux.",
    acces: "Dossier investisseur adressé au gestionnaire du véhicule visé.",
    source: "https://fr.allafrica.com/stories/202511070297.html", releveLe: R,
  },
  {
    code: "AFAWA-G4G", nom: "AFAWA « Garantie pour la croissance » (entreprises détenues par des femmes)", organisme: "Banque africaine de développement, avec des banques partenaires", pays: ["REGION"], nature: "GARANTIE",
    besoins: ["INVESTISSEMENT", "BFR"], cible: { femmes: true },
    resume: "Mécanisme de garantie qui couvre jusqu'à 75 % du risque des prêts accordés aux entreprises détenues par des femmes, par l'intermédiaire de banques partenaires (Ecobank, par exemple).",
    acces: "Demander à la banque si elle dispose d'une ligne AFAWA et si le dossier peut y être adossé.",
    source: "https://fr.allafrica.com/stories/202605180724.html", releveLe: R,
  },
  {
    code: "BAD-BRIDGE-CI", nom: "Garantie BAD chez Bridge Bank Côte d'Ivoire (PME orientées genre)", organisme: "Bridge Bank Group Côte d'Ivoire", pays: ["CI"], nature: "GARANTIE",
    besoins: ["INVESTISSEMENT", "BFR"], cible: { femmes: true, pme: true },
    resume: "Fin 2025, la BAD a accordé à Bridge Bank Côte d'Ivoire une garantie de 6,6 milliards de FCFA permettant de couvrir jusqu'à 75 % des financements aux PME orientées genre.",
    acces: "Dossier de crédit déposé chez Bridge Bank Côte d'Ivoire.",
    source: "https://fr.allafrica.com/stories/202607100279.html", releveLe: R,
  },
  {
    code: "IFC-BRIDGE-RSF", nom: "Partage de risques IFC – Bridge Bank (crédits court terme PME)", organisme: "Bridge Bank Group Côte d'Ivoire", pays: ["CI", "SN"], nature: "GARANTIE",
    besoins: ["BFR"], cible: { femmes: true, pme: true },
    resume: "IFC garantit 50 % d'un portefeuille de prêts à court terme accordés par Bridge Bank à des PME en Côte d'Ivoire et au Sénégal, en particulier celles détenues et dirigées par des femmes.",
    acces: "Crédit de trésorerie demandé à Bridge Bank.",
    source: "https://www.ifc.org/fr/pressroom/2024/28296", releveLe: R,
  },
  {
    code: "COFINA-OEEB-CI", nom: "Facilité COFINA Côte d'Ivoire – OeEB (MPME)", organisme: "COFINA Côte d'Ivoire", pays: ["CI"], nature: "LIGNE",
    besoins: ["INVESTISSEMENT", "BFR"], cible: { femmes: true, pme: true },
    resume: "Facilité de 12 millions d'euros (environ 7,87 milliards de FCFA) signée le 30 novembre 2026 avec la Banque autrichienne de développement en faveur des micro, petites et moyennes entreprises, avec un volet entrepreneuriat féminin.",
    acces: "Dossier de crédit déposé chez COFINA Côte d'Ivoire.",
    source: "https://www.koaci.com/index.php/article/2026/12/08/cote-divoire/economie/cote-divoire-financement-des-pme-un-partenariat-de-787-milliards-fcfa-ouvre-de-nouvelles-perspectives-aux-entrepreneurs-ivoiriens_203471.html", releveLe: R,
  },
  {
    code: "BERD-ECOBANK-SN", nom: "Ligne de financement du commerce BERD – Ecobank Sénégal", organisme: "Ecobank Sénégal", pays: ["SN"], nature: "LIGNE",
    besoins: ["COMMERCE_INTERNATIONAL"], cible: { pme: true },
    resume: "Première ligne de 15 millions d'euros de la BERD au Sénégal, pour soutenir les opérations d'importation et d'exportation des entreprises par l'intermédiaire d'Ecobank Sénégal.",
    acces: "Demande de financement d'import ou d'export (crédit documentaire, garantie) chez Ecobank Sénégal.",
    source: "https://fr.apanews.net/?p=308502", releveLe: R,
  },
  {
    code: "ADEPME", nom: "Accompagnement ADEPME", organisme: "Agence de développement et d'encadrement des PME", pays: ["SN"], nature: "ACCOMPAGNEMENT",
    besoins: ["STRUCTURATION"], cible: { pme: true },
    resume: "Agence publique qui accompagne les PME à fort potentiel (structuration, mise en relation avec les financeurs) ; points focaux régionaux, dont Saint-Louis depuis avril 2026.",
    acces: "Prise de contact avec l'ADEPME ou son point focal régional.",
    source: "https://fr.allafrica.com/stories/202604150402.html", releveLe: R,
  },
  {
    code: "BRVM-ELITE", nom: "Programme ELITE BRVM Lounge et troisième compartiment", organisme: "Bourse régionale des valeurs mobilières", pays: ["REGION"], nature: "BOURSE",
    besoins: ["FONDS_PROPRES", "STRUCTURATION"], cible: { pme: true },
    resume: "Programme qui prépare les PME à fort potentiel à entrer au troisième compartiment de la BRVM, dédié aux PME, en améliorant leur gouvernance et leur reporting ; une trentaine d'entreprises accompagnées.",
    acces: "Candidature au programme ; voir aussi le diagnostic « prêt pour un investisseur » de Cabinet 360.",
    source: "https://forbesafrique.com/?p=43166", releveLe: R,
  },
  {
    code: "AFFACTURAGE-SN", nom: "Affacturage (Sénégal)", organisme: "Établissements de crédit pratiquant l'affacturage", pays: ["SN"], nature: "AFFACTURAGE",
    besoins: ["CREANCES", "BFR"],
    resume: "Le Sénégal a adopté le 21 mai 2026 la loi n° 09/2026 qui transpose la loi uniforme UMOA sur l'affacturage ; les contrats sont inscrits au Registre du commerce et du crédit mobilier.",
    acces: "Repérer les factures cessibles dans Cabinet 360, puis présenter le portefeuille à un établissement pratiquant l'affacturage.",
    source: "https://www.vie-publique.sn/actualites/406/adoption-projets-de-loi-sur-le-credit-bail-et-affacturage", releveLe: R,
    statut: "Vérifier la promulgation et les textes d'application avant de présenter le dispositif comme pleinement en vigueur.",
  },
  {
    code: "AFFACTURAGE-CI", nom: "Affacturage (Côte d'Ivoire)", organisme: "Établissements de crédit pratiquant l'affacturage", pays: ["CI"], nature: "AFFACTURAGE",
    besoins: ["CREANCES", "BFR"],
    resume: "L'affacturage est encadré par la loi n° 2023-423 du 22 mai 2023 relative à l'activité d'affacturage en Côte d'Ivoire.",
    acces: "Repérer les factures cessibles dans Cabinet 360, puis présenter le portefeuille à un établissement pratiquant l'affacturage.",
    source: "https://www.dgbf.ci/wp-content/uploads/2025/11/Annexe1-Annexe-Fiscale.pdf", releveLe: R,
  },
  {
    code: "CREDIT-BAIL-SN", nom: "Crédit-bail (Sénégal)", organisme: "Établissements de crédit-bail", pays: ["SN"], nature: "CREDIT_BAIL",
    besoins: ["INVESTISSEMENT"],
    resume: "Le projet de loi n° 08/2026, adopté le 21 mai 2026, transpose la loi uniforme UMOA sur le crédit-bail et abroge la loi de 2012.",
    acces: "Demande de crédit-bail pour l'équipement visé ; simulation dans l'écran Crédit-bail de Cabinet 360.",
    source: "https://www.vie-publique.sn/actualites/406/adoption-projets-de-loi-sur-le-credit-bail-et-affacturage", releveLe: R,
  },
];

const NATURE_GARANTIE: Guichet[] = FONDS_GARANTIE.map((f) => ({
  code: `GARANTIE-${f.sigle.replace(/\W+/g, "-").toUpperCase()}`,
  nom: `${f.sigle} — ${f.nom}`,
  organisme: f.sigle,
  pays: [f.pays],
  nature: "GARANTIE" as const,
  besoins: ["INVESTISSEMENT", "BFR"] as Besoin[],
  cible: /femme/i.test(f.resume) ? { femmes: true, pme: true } : { pme: true },
  resume: f.resume,
  acces: "Le plus souvent par la banque, qui sollicite la garantie pour le crédit qu'elle accorde.",
  source: f.source,
  releveLe: RELEVE_GARANTIES,
  statut: f.statut,
}));

export const GUICHETS: Guichet[] = [...AUTRES, ...NATURE_GARANTIE];

export type ProfilFinancement = {
  pays: string;
  besoins: Besoin[];
  dirigeeParFemme?: boolean;
  startup?: boolean;
  montant?: number;
};

export type Correspondance = { guichet: Guichet; score: number; raisons: string[] };

/** Classe les guichets du pays (et régionaux) selon le besoin et le public prioritaire. */
export function guichetsPour(p: ProfilFinancement, catalogue = GUICHETS): Correspondance[] {
  const res: Correspondance[] = [];
  for (const g of catalogue) {
    const dansPays = g.pays.includes(p.pays);
    if (!dansPays && !g.pays.includes("REGION")) continue;
    const besoinsCommuns = g.besoins.filter((b) => p.besoins.includes(b));
    if (p.besoins.length && !besoinsCommuns.length) continue;
    let score = besoinsCommuns.length * 3 + (dansPays ? 2 : 0);
    const raisons: string[] = [];
    if (besoinsCommuns.length) raisons.push(`Répond au besoin : ${besoinsCommuns.map((b) => LIBELLE_BESOIN[b].toLowerCase()).join(", ")}.`);
    raisons.push(dansPays ? "Guichet du pays du client." : "Dispositif régional (UEMOA).");
    if (g.cible?.femmes) {
      if (p.dirigeeParFemme) { score += 3; raisons.push("Public prioritaire : entreprises détenues ou dirigées par des femmes."); }
      else if (!g.cible.pme) score -= 2;
    }
    if (g.cible?.startups && p.startup) { score += 2; raisons.push("Ouvert aux start-ups."); }
    if (g.statut) raisons.push(`À vérifier : ${g.statut}`);
    res.push({ guichet: g, score, raisons });
  }
  return res.sort((a, b) => b.score - a.score || a.guichet.nom.localeCompare(b.guichet.nom));
}

export const LIBELLE_BESOIN: Record<Besoin, string> = {
  INVESTISSEMENT: "Investissement (équipement, immobilier)",
  BFR: "Trésorerie et besoin en fonds de roulement",
  CREANCES: "Financer les factures clients",
  FONDS_PROPRES: "Fonds propres (investisseur)",
  COMMERCE_INTERNATIONAL: "Import et export",
  STRUCTURATION: "Accompagnement et structuration",
};

export const LIBELLE_NATURE: Record<NatureGuichet, string> = {
  BANQUE: "Banque", GARANTIE: "Garantie", LIGNE: "Ligne de crédit dédiée", FONDS_PROPRES: "Fonds propres",
  SUBVENTION: "Subvention", AFFACTURAGE: "Affacturage", CREDIT_BAIL: "Crédit-bail", ACCOMPAGNEMENT: "Accompagnement", BOURSE: "Bourse",
};

export const STATUTS_DEMANDE = ["A_PREPARER", "DEPOSEE", "EN_ETUDE", "COMPLEMENT", "ACCORDEE", "REFUSEE", "ABANDONNEE"] as const;
export type StatutDemande = (typeof STATUTS_DEMANDE)[number];
export const LIBELLE_STATUT_DEMANDE: Record<StatutDemande, string> = {
  A_PREPARER: "À préparer", DEPOSEE: "Déposée", EN_ETUDE: "En étude", COMPLEMENT: "Complément demandé",
  ACCORDEE: "Accordée", REFUSEE: "Refusée", ABANDONNEE: "Abandonnée",
};

/** Synthèse d'un portefeuille de demandes : en cours, accordées, taux d'accord, relances dues. */
export function syntheseDemandes(demandes: { statut: string; montant: number; montantAccorde?: number | null; prochaineRelance?: Date | string | null }[], maintenant: Date) {
  const enCours = demandes.filter((d) => ["A_PREPARER", "DEPOSEE", "EN_ETUDE", "COMPLEMENT"].includes(d.statut));
  const accordees = demandes.filter((d) => d.statut === "ACCORDEE");
  const decidees = demandes.filter((d) => d.statut === "ACCORDEE" || d.statut === "REFUSEE");
  const relances = enCours.filter((d) => d.prochaineRelance && new Date(d.prochaineRelance).getTime() <= maintenant.getTime());
  return {
    enCours: enCours.length,
    montantEnCours: enCours.reduce((s, d) => s + (d.montant || 0), 0),
    accordees: accordees.length,
    montantAccorde: accordees.reduce((s, d) => s + (d.montantAccorde ?? d.montant ?? 0), 0),
    tauxAccord: decidees.length ? Math.round((accordees.length / decidees.length) * 100) : null,
    relancesDues: relances.length,
  };
}
