import { z } from "zod";

// Packs sectoriels : diligences propres à un secteur réglementé, à cocher dossier par dossier.
// Contenu volontairement QUALITATIF : aucun taux, seuil ou ratio prudentiel chiffré n'est repris ici, car ils changent
// par instruction et par pays. Chaque point renvoie au texte à consulter dans sa version en vigueur ; le cabinet
// complète les chiffres depuis la source officielle. Références « validées provisoirement », à confirmer par l'expert.

export type PointPack = { id: string; theme: string; libelle: string; reference?: string };
export type Pack = { cle: string; titre: string; perimetre: string; referentiels: { libelle: string; url?: string }[]; points: PointPack[] };

const p = (id: string, theme: string, libelle: string, reference?: string): PointPack => ({ id, theme, libelle, reference });

export const PACKS: Pack[] = [
  {
    cle: "MICROFINANCE",
    titre: "Systèmes financiers décentralisés (microfinance, UMOA)",
    perimetre: "Institutions de microfinance agréées dans l'UMOA : mutuelles, coopératives d'épargne et de crédit, sociétés de microfinance.",
    referentiels: [
      { libelle: "Loi portant réglementation des SFD et ses textes d'application (BCEAO)", url: "https://www.bceao.int" },
      { libelle: "Référentiel comptable spécifique des SFD de l'UMOA (BCEAO)", url: "https://www.bceao.int" },
      { libelle: "Instructions BCEAO sur les normes prudentielles et le reporting des SFD (version en vigueur)", url: "https://www.bceao.int" },
    ],
    points: [
      p("mf-agrement", "Cadre", "Agrément ou autorisation d'exercer en cours de validité et périmètre d'activité respecté"),
      p("mf-plan", "Comptabilité", "Comptes tenus selon le référentiel comptable des SFD, et non le SYSCOHADA des entreprises", "Référentiel comptable spécifique des SFD"),
      p("mf-encours", "Crédit", "Rapprochement de l'encours de crédit du système d'information de gestion avec la comptabilité, par produit et par agence"),
      p("mf-classement", "Crédit", "Classement des créances par ancienneté des impayés et provisionnement selon les règles de l'instruction en vigueur", "Instruction BCEAO sur les créances en souffrance"),
      p("mf-restructure", "Crédit", "Identification et suivi des crédits restructurés ou rééchelonnés"),
      p("mf-epargne", "Épargne", "Rapprochement des dépôts de la clientèle (comptes individuels) avec la comptabilité ; comptes dormants identifiés"),
      p("mf-prudentiel", "Prudentiel", "Calcul des normes prudentielles de l'instruction en vigueur (liquidité, solvabilité, division des risques, risques sur les dirigeants) et comparaison aux seuils officiels"),
      p("mf-reporting", "Reporting", "États périodiques transmis à l'autorité de contrôle dans les délais, cohérents avec les comptes"),
      p("mf-dirigeants", "Gouvernance", "Prêts aux dirigeants, administrateurs et personnel recensés et autorisés selon les règles applicables"),
      p("mf-lbc", "Conformité", "Dispositif de lutte contre le blanchiment et le financement du terrorisme : connaissance du client, déclarations de soupçon"),
      p("mf-caisse", "Trésorerie", "Inventaires de caisse des agences et rapprochements bancaires et mobile money à la clôture"),
    ],
  },
  {
    cle: "ASSURANCE_CIMA",
    titre: "Assurance (zone CIMA)",
    perimetre: "Sociétés d'assurance et de réassurance, intermédiaires, des États membres de la CIMA.",
    referentiels: [
      { libelle: "Code des assurances des États membres de la CIMA (version en vigueur)", url: "https://cima-afrique.org" },
      { libelle: "Plan comptable des assurances du Code CIMA et états réglementaires" },
    ],
    points: [
      p("as-agrement", "Cadre", "Agrément par branche et respect des branches exploitées"),
      p("as-plan", "Comptabilité", "Comptes tenus selon le plan comptable du Code CIMA et états réglementaires (dont états C) produits", "Code CIMA, livre IV"),
      p("as-primes", "Primes", "Exhaustivité des primes émises : rapprochement production technique et comptabilité, annulations et primes à annuler"),
      p("as-encaissement", "Primes", "Règle de paiement préalable de la prime avant prise d'effet de la garantie vérifiée sur échantillon"),
      p("as-sap", "Provisions techniques", "Provisions pour sinistres à payer : inventaire dossier par dossier, tardifs, cadence de liquidation des exercices antérieurs (boni et mali)"),
      p("as-ppnc", "Provisions techniques", "Provisions pour primes non acquises et autres provisions techniques calculées selon les méthodes du Code"),
      p("as-couverture", "Prudentiel", "Couverture des engagements réglementés par des actifs admis, avec les règles de dispersion et de localisation du Code"),
      p("as-marge", "Prudentiel", "Marge de solvabilité calculée selon le Code et comparée au minimum réglementaire"),
      p("as-reassurance", "Réassurance", "Traités en vigueur, comptes de réassurance rapprochés, cessions conformes aux règles applicables"),
      p("as-intermediaires", "Intermédiaires", "Soldes des intermédiaires (agents, courtiers) circularisés et anciens soldes analysés"),
      p("as-delais", "Reporting", "Dossier annuel transmis à la direction nationale des assurances et à la commission de contrôle dans les délais"),
    ],
  },
  {
    cle: "COOPERATIVE",
    titre: "Sociétés coopératives (OHADA)",
    perimetre: "Sociétés coopératives simplifiées et coopératives avec conseil d'administration, et leurs unions et fédérations.",
    referentiels: [
      { libelle: "Acte uniforme relatif au droit des sociétés coopératives (OHADA, 2010)", url: "https://www.ohada.org" },
      { libelle: "SYSCOHADA révisé (dispositions applicables aux entités à but non lucratif et coopératives selon leur activité)" },
    ],
    points: [
      p("co-forme", "Cadre", "Forme retenue (simplifiée ou avec conseil d'administration) et immatriculation au registre des sociétés coopératives", "Acte uniforme coopératives"),
      p("co-statuts", "Gouvernance", "Statuts et règlement intérieur à jour ; principe « un membre, une voix » respecté en assemblée"),
      p("co-registre", "Gouvernance", "Registre des membres à jour : adhésions, retraits, exclusions, parts sociales souscrites et libérées"),
      p("co-capital", "Capital", "Capital variable : rapprochement des parts sociales avec le registre et traitement des remboursements aux membres sortants"),
      p("co-operations", "Activité", "Distinction des opérations avec les membres et avec les tiers, et respect des limites statutaires"),
      p("co-ristournes", "Résultat", "Affectation des excédents conforme aux statuts : réserves obligatoires, ristournes au prorata des opérations, intérêt limité aux parts"),
      p("co-ag", "Gouvernance", "Assemblée générale annuelle tenue dans les délais, procès-verbaux signés et approbation des comptes"),
      p("co-controle", "Contrôle", "Commission de surveillance ou organe de contrôle prévu par l'Acte uniforme constitué et ayant rendu compte"),
      p("co-subventions", "Financement", "Subventions et fonds de projet suivis séparément, avec justification de leur emploi"),
    ],
  },
  {
    cle: "FINANCE_ISLAMIQUE",
    titre: "Finance islamique",
    perimetre: "Établissements et guichets proposant des produits conformes à la charia (mourabaha, ijara, moucharaka, moudaraba, salam, istisna).",
    referentiels: [
      { libelle: "Normes comptables et de gouvernance de l'AAOIFI", url: "https://aaoifi.com" },
      { libelle: "Dispositif réglementaire BCEAO relatif à la finance islamique dans l'UMOA (version en vigueur)", url: "https://www.bceao.int" },
    ],
    points: [
      p("fi-conseil", "Gouvernance", "Comité de conformité à la charia constitué, avis rendus sur chaque produit et rapport annuel"),
      p("fi-produits", "Produits", "Fiche de chaque produit (nature du contrat, transfert de propriété, partage des profits et pertes) et traitement comptable correspondant"),
      p("fi-mourabaha", "Comptabilité", "Mourabaha : acquisition effective du bien avant revente, marge reconnue au rythme convenu, pas d'intérêt de retard capitalisé"),
      p("fi-ijara", "Comptabilité", "Ijara : actif loué inscrit et amorti chez le bailleur ou traité selon la norme retenue ; option de transfert documentée"),
      p("fi-pertes", "Comptabilité", "Moucharaka et moudaraba : quote-part de pertes supportée par le financeur, comptes d'investissement des déposants distincts des dépôts"),
      p("fi-purification", "Conformité", "Revenus non conformes identifiés, isolés et affectés à des œuvres caritatives (purification)"),
      p("fi-pcr", "Comptabilité", "Réserves de lissage des profits et de risque d'investissement suivies et présentées selon la norme retenue"),
      p("fi-cloison", "Organisation", "Pour un guichet : cloisonnement comptable et financier entre activité islamique et activité conventionnelle"),
      p("fi-passerelle", "Reporting", "Passerelle entre les normes retenues (AAOIFI) et le référentiel réglementaire local pour les états remis à l'autorité de contrôle"),
    ],
  },
  {
    cle: "EXTRACTIF",
    titre: "Industries extractives (mines, pétrole, gaz)",
    perimetre: "Titulaires de permis de recherche ou d'exploitation, sous-traitants miniers et pétroliers.",
    referentiels: [
      { libelle: "Code minier ou code pétrolier du pays, convention minière ou contrat de partage de production du titulaire" },
      { libelle: "Norme ITIE (Initiative pour la transparence dans les industries extractives)", url: "https://eiti.org" },
      { libelle: "SYSCOHADA révisé (dépenses d'exploration et d'évaluation, démantèlement)" },
    ],
    points: [
      p("ex-titre", "Cadre", "Titre minier ou pétrolier en vigueur, obligations de travaux et d'investissement du permis suivies"),
      p("ex-convention", "Fiscalité", "Régime fiscal et douanier de la convention ou du contrat (stabilité, exonérations, durée) appliqué et non dépassé"),
      p("ex-exploration", "Comptabilité", "Dépenses d'exploration et d'évaluation : politique d'activation ou de charge documentée, dépréciation en cas d'abandon"),
      p("ex-redevances", "Fiscalité", "Redevances et taxes propres au secteur calculées sur l'assiette prévue (production, valeur carreau mine ou prix de référence) et déclarées"),
      p("ex-production", "Activité", "Rapprochement des volumes produits, vendus et en stock avec les déclarations aux administrations"),
      p("ex-cpp", "Contrats pétroliers", "Contrat de partage de production : coûts récupérables, plafond de récupération et partage du profit oil conformes au contrat"),
      p("ex-rehabilitation", "Provisions", "Provision pour réhabilitation et démantèlement, et fonds de garantie environnementale lorsque le code l'exige"),
      p("ex-contenu", "Conformité", "Obligations de contenu local (emplois, sous-traitance, achats) suivies et rapportées"),
      p("ex-itie", "Transparence", "Paiements à l'État rapprochés pour le rapport ITIE du pays ; propriétaires réels déclarés"),
      p("ex-pt", "Fiscalité", "Transactions avec le groupe (assistance technique, ventes de production, financement) documentées au titre des prix de transfert"),
    ],
  },
];

export const CLES_PACKS = PACKS.map((x) => x.cle) as [string, ...string[]];
const id24 = z.string().regex(/^[a-f0-9]{24}$/i);
export const revuePackCreation = z.object({
  clientId: id24,
  pack: z.enum(CLES_PACKS),
  exercice: z.number().int().min(1990).max(2100),
  reponses: z.record(z.string(), z.object({ reponse: z.enum(["OUI", "PARTIEL", "NON", "NA"]), commentaire: z.string().max(1000).optional() })).optional(),
  synthese: z.string().max(10000).nullable().optional(),
});
export const revuePackMaj = revuePackCreation.partial();

export function avancement(pack: Pack, reponses: Record<string, { reponse: string }> = {}) {
  const faits = pack.points.filter((pt) => reponses[pt.id]).length;
  const anomalies = pack.points.filter((pt) => ["NON", "PARTIEL"].includes(reponses[pt.id]?.reponse ?? "")).length;
  return { faits, total: pack.points.length, anomalies };
}
