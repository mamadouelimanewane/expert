// Questionnaires de contrôle interne par cycle : une réponse « non » révèle une faiblesse, qui oriente les travaux
// de révision (diligences) et alimente la lettre de recommandations. Questions génériques, à adapter par le cabinet.

export type Question = { id: string; texte: string; risque: string; diligence: string; recommandation: string };
export type Cycle = { code: string; libelle: string; questions: Question[] };
export type Reponse = { reponse: "OUI" | "NON" | "NA"; commentaire?: string };

export const CYCLES_CI: Cycle[] = [
  { code: "VENTES", libelle: "Ventes et clients", questions: [
    { id: "V1", texte: "Les commandes ou contrats clients sont-ils approuvés avant livraison (prix, conditions, limite de crédit) ?", risque: "Ventes non autorisées, créances irrécouvrables.", diligence: "Remonter un échantillon de factures jusqu'aux commandes approuvées ; revoir les dépassements de limite de crédit.", recommandation: "Faire approuver chaque commande et fixer une limite de crédit par client, contrôlée avant livraison." },
    { id: "V2", texte: "Les factures sont-elles numérotées en continu et la séquence est-elle contrôlée ?", risque: "Ventes omises ou factures supprimées.", diligence: "Contrôler la continuité de la numérotation des factures sur l'exercice.", recommandation: "Utiliser une numérotation continue et automatique, et contrôler chaque mois l'absence de trous." },
    { id: "V3", texte: "Chaque livraison est-elle rapprochée d'une facture ?", risque: "Ventes livrées non facturées, erreurs de séparation des exercices.", diligence: "Rapprocher les bons de livraison de fin d'exercice des factures (test de séparation des exercices).", recommandation: "Rapprocher systématiquement bons de livraison et factures, et suivre les livraisons non facturées." },
    { id: "V4", texte: "Les avoirs sont-ils autorisés par une personne distincte de celle qui vend ?", risque: "Avoirs fictifs masquant des détournements d'encaissements.", diligence: "Revoir les avoirs de l'exercice, en particulier après la clôture, et leur justification.", recommandation: "Réserver l'émission des avoirs à un responsable distinct des commerciaux, avec justificatif." },
    { id: "V5", texte: "Les créances échues sont-elles relancées et revues pour dépréciation ?", risque: "Créances surévaluées au bilan.", diligence: "Analyser la balance âgée ; apprécier la dépréciation des créances anciennes ou litigieuses.", recommandation: "Instaurer une procédure de relance écrite et une revue trimestrielle des créances douteuses." },
    { id: "V6", texte: "Les encaissements sont-ils rapprochés des factures (lettrage) régulièrement ?", risque: "Encaissements non imputés, soldes clients erronés.", diligence: "Revoir les soldes clients non lettrés et les encaissements non affectés.", recommandation: "Lettrer les comptes clients au moins chaque mois." },
  ] },
  { code: "ACHATS", libelle: "Achats et fournisseurs", questions: [
    { id: "A1", texte: "Les achats sont-ils précédés d'une commande approuvée ?", risque: "Achats non autorisés ou non nécessaires.", diligence: "Remonter un échantillon d'achats jusqu'aux bons de commande approuvés.", recommandation: "Exiger un bon de commande approuvé au-delà d'un montant fixé." },
    { id: "A2", texte: "Les factures fournisseurs sont-elles rapprochées des commandes et des réceptions avant paiement ?", risque: "Paiement de prestations non reçues ou surfacturées.", diligence: "Tester le rapprochement commande, réception, facture sur un échantillon.", recommandation: "Ne payer une facture qu'après rapprochement avec la commande et le bon de réception." },
    { id: "A3", texte: "La création des fournisseurs et la modification de leurs coordonnées bancaires sont-elles contrôlées par une personne indépendante ?", risque: "Fournisseurs fictifs, fraude au changement de coordonnées bancaires.", diligence: "Revoir les créations de fournisseurs et les modifications de coordonnées bancaires de l'exercice.", recommandation: "Faire valider toute création de fournisseur et tout changement de coordonnées bancaires par un responsable, après contre-appel." },
    { id: "A4", texte: "Les paiements sont-ils autorisés par une personne distincte de celle qui enregistre les factures ?", risque: "Détournement de fonds par une même personne qui saisit et paie.", diligence: "Revoir la séparation des tâches et un échantillon de paiements et de leurs autorisations.", recommandation: "Séparer l'enregistrement des factures et l'autorisation des paiements ; prévoir une double signature au-delà d'un seuil." },
    { id: "A5", texte: "Les factures non parvenues sont-elles recensées à la clôture ?", risque: "Charges omises, résultat surévalué.", diligence: "Rechercher les passifs non comptabilisés (factures reçues après la clôture, réceptions sans facture).", recommandation: "Recenser à chaque clôture les réceptions non facturées et les comptabiliser en factures non parvenues." },
  ] },
  { code: "PAIE", libelle: "Personnel et paie", questions: [
    { id: "P1", texte: "Les embauches, départs et modifications de salaire sont-ils autorisés par écrit ?", risque: "Salariés fictifs, rémunérations non autorisées.", diligence: "Rapprocher les mouvements de personnel des contrats et des décisions écrites.", recommandation: "Conserver une décision écrite et signée pour chaque embauche, départ et modification de salaire." },
    { id: "P2", texte: "Le fichier du personnel est-il rapproché de la paie chaque mois ?", risque: "Salaires versés à des personnes sorties des effectifs.", diligence: "Rapprocher l'effectif payé du registre du personnel sur plusieurs mois.", recommandation: "Rapprocher chaque mois le livre de paie du registre du personnel." },
    { id: "P3", texte: "Les déclarations sociales et fiscales sur salaires sont-elles rapprochées de la comptabilité ?", risque: "Cotisations ou impôts sur salaires omis, redressements.", diligence: "Rapprocher les déclarations sociales et fiscales des comptes de charges et de dettes.", recommandation: "Rapprocher chaque trimestre les déclarations sociales et fiscales de la comptabilité." },
    { id: "P4", texte: "Les salaires sont-ils payés par virement, avec rapprochement des montants payés et du net à payer ?", risque: "Paiements en espèces non justifiés, erreurs de paiement.", diligence: "Rapprocher le net à payer des virements et du compte de rémunérations dues.", recommandation: "Payer les salaires par virement et rapprocher chaque mois le net à payer des virements." },
    { id: "P5", texte: "Les avances et prêts au personnel sont-ils suivis et retenus sur les salaires ?", risque: "Avances non remboursées, créances sur le personnel surévaluées.", diligence: "Analyser les comptes d'avances au personnel et leur apurement.", recommandation: "Tenir un échéancier des avances et prêts au personnel, retenu automatiquement sur la paie." },
  ] },
  { code: "TRESORERIE", libelle: "Trésorerie", questions: [
    { id: "T1", texte: "Les rapprochements bancaires sont-ils faits chaque mois et revus par un responsable ?", risque: "Opérations bancaires non comptabilisées, détournements non détectés.", diligence: "Revoir les rapprochements de clôture et les suspens anciens ; circulariser les banques.", recommandation: "Établir chaque mois les rapprochements bancaires, revus et signés par un responsable." },
    { id: "T2", texte: "Les pouvoirs bancaires sont-ils à jour et limités aux personnes habilitées ?", risque: "Paiements par des personnes non habilitées.", diligence: "Obtenir la liste des signataires auprès des banques (circularisation) et la comparer aux habilitations.", recommandation: "Mettre à jour les pouvoirs bancaires à chaque départ et limiter les signatures uniques." },
    { id: "T3", texte: "La caisse est-elle comptée régulièrement par une personne indépendante, avec un plafond ?", risque: "Manquants de caisse, dépenses non justifiées.", diligence: "Procéder à un comptage de caisse et revoir les dépenses de caisse importantes.", recommandation: "Plafonner la caisse et la faire compter chaque mois par une personne indépendante du caissier." },
    { id: "T4", texte: "Les comptes de monnaie électronique (mobile money) de l'entreprise sont-ils rapprochés comme des comptes bancaires ?", risque: "Mouvements non comptabilisés ou détournés.", diligence: "Obtenir les relevés des comptes de monnaie électronique et les rapprocher de la comptabilité.", recommandation: "Traiter chaque compte de monnaie électronique comme un compte bancaire : relevé mensuel et rapprochement." },
    { id: "T5", texte: "Les personnes qui enregistrent les opérations sont-elles séparées de celles qui détiennent les moyens de paiement ?", risque: "Une même personne peut détourner et masquer.", diligence: "Revoir l'organisation et les droits d'accès aux moyens de paiement et au logiciel.", recommandation: "Séparer la tenue de la comptabilité, la garde des fonds et l'autorisation des paiements." },
  ] },
  { code: "IMMOBILISATIONS", libelle: "Immobilisations", questions: [
    { id: "I1", texte: "Les investissements sont-ils autorisés (budget, seuil d'approbation) ?", risque: "Investissements non autorisés.", diligence: "Rapprocher les acquisitions de l'exercice des autorisations et des factures.", recommandation: "Soumettre chaque investissement au-delà d'un seuil à l'approbation de la direction." },
    { id: "I2", texte: "Un registre des immobilisations est-il tenu et rapproché de la comptabilité ?", risque: "Immobilisations ou amortissements erronés.", diligence: "Rapprocher le registre de la balance (valeurs brutes et amortissements).", recommandation: "Tenir le registre à jour et le rapprocher de la comptabilité à chaque clôture." },
    { id: "I3", texte: "Un inventaire physique des immobilisations est-il réalisé périodiquement ?", risque: "Biens disparus ou hors service encore inscrits à l'actif.", diligence: "Vérifier physiquement un échantillon d'immobilisations importantes.", recommandation: "Réaliser un inventaire physique des immobilisations au moins tous les deux ans, avec étiquetage." },
    { id: "I4", texte: "Les cessions et mises au rebut sont-elles autorisées et comptabilisées ?", risque: "Sorties d'actif non comptabilisées, produits de cession détournés.", diligence: "Revoir les sorties de l'exercice et les produits de cession correspondants.", recommandation: "Exiger une autorisation écrite pour toute cession ou mise au rebut, transmise à la comptabilité." },
  ] },
  { code: "STOCKS", libelle: "Stocks", questions: [
    { id: "S1", texte: "Un inventaire physique est-il réalisé à la clôture selon des instructions écrites ?", risque: "Stocks surévalués ou sous-évalués.", diligence: "Assister à l'inventaire physique et réaliser des comptages par sondage.", recommandation: "Rédiger des instructions d'inventaire et organiser un comptage contradictoire à chaque clôture." },
    { id: "S2", texte: "Les entrées et sorties de stock sont-elles enregistrées sur des documents numérotés ?", risque: "Mouvements non enregistrés, écarts d'inventaire inexpliqués.", diligence: "Contrôler la continuité des bons d'entrée et de sortie autour de la clôture.", recommandation: "Enregistrer chaque mouvement de stock sur un bon numéroté, saisi au fil de l'eau." },
    { id: "S3", texte: "L'accès aux stocks est-il restreint aux personnes autorisées ?", risque: "Vols et pertes.", diligence: "Visiter les lieux de stockage et apprécier la protection physique.", recommandation: "Restreindre l'accès au magasin et désigner un responsable des stocks." },
    { id: "S4", texte: "Les articles à rotation lente ou obsolètes sont-ils identifiés et dépréciés ?", risque: "Stocks surévalués.", diligence: "Analyser la rotation des articles et la dépréciation des stocks anciens.", recommandation: "Revoir chaque année les articles sans mouvement depuis plus de douze mois et les déprécier." },
    { id: "S5", texte: "Les écarts d'inventaire sont-ils analysés et approuvés ?", risque: "Pertes non expliquées, fraudes masquées.", diligence: "Revoir l'analyse des écarts entre inventaire permanent et comptage.", recommandation: "Analyser et faire approuver par la direction tout écart d'inventaire significatif." },
  ] },
];

const NIVEAUX = { NON_EVALUE: "Non évalué", FAIBLE: "Faible", MODERE: "Modéré", ELEVE: "Élevé" } as const;
export type NiveauRisque = keyof typeof NIVEAUX;
export const LIBELLE_NIVEAU = NIVEAUX;

/** Évaluation d'un cycle : nombre de faiblesses et niveau de risque de contrôle (aide au jugement). */
export function evaluerCycle(cycle: Cycle, reponses: Record<string, Reponse>) {
  const repondues = cycle.questions.filter((q) => reponses[q.id] && reponses[q.id].reponse !== "NA");
  const faiblesses = cycle.questions.filter((q) => reponses[q.id]?.reponse === "NON");
  const completes = cycle.questions.every((q) => !!reponses[q.id]);
  let niveau: NiveauRisque = "NON_EVALUE";
  if (repondues.length) {
    const part = faiblesses.length / repondues.length;
    niveau = faiblesses.length === 0 ? "FAIBLE" : faiblesses.length >= 2 || part >= 0.4 ? "ELEVE" : "MODERE";
  }
  return { code: cycle.code, libelle: cycle.libelle, repondues: repondues.length, total: cycle.questions.length, completes, faiblesses: faiblesses.map((q) => ({ ...q, commentaire: reponses[q.id]?.commentaire ?? "" })), niveau };
}

/** Points de la lettre de recommandations : une faiblesse = constat, risque, recommandation. */
export function lettreRecommandations(evaluations: ReturnType<typeof evaluerCycle>[], dossier: string, exercice: number) {
  const points = evaluations.flatMap((e) => e.faiblesses.map((f) => ({ cycle: e.libelle, ...f })));
  if (!points.length) return { points, texte: "" };
  const lignes = [`Lettre de recommandations — ${dossier} — exercice ${exercice}`, "", "À l'occasion de nos travaux, nous avons relevé les points suivants, que nous soumettons à votre attention :", ""];
  points.forEach((p, i) => {
    lignes.push(`${i + 1}. ${p.cycle} — ${p.texte.replace(/ \?$/, "")}`);
    lignes.push(`   Constat : la réponse à ce point de contrôle est négative${p.commentaire ? ` (${p.commentaire})` : ""}.`);
    lignes.push(`   Risque : ${p.risque}`);
    lignes.push(`   Recommandation : ${p.recommandation}`);
    lignes.push("");
  });
  lignes.push("Nous restons à votre disposition pour vous accompagner dans la mise en œuvre de ces recommandations.");
  return { points, texte: lignes.join("\n") };
}
