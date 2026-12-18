// Bibliothèque d'agents prêts à l'emploi : des consignes éprouvées, à ajouter
// en un clic puis à adapter à la méthode du cabinet.

export type ModeleAgent = { nom: string; domaine: string; portee: "DOSSIER" | "PORTEFEUILLE" | "CABINET"; frequence: "MANUELLE" | "MENSUELLE"; consignes: string };

export const BIBLIOTHEQUE_AGENTS: ModeleAgent[] = [
  // Production
  { domaine: "Production", nom: "Contrôle TVA du mois", portee: "DOSSIER", frequence: "MENSUELLE", consignes: "Vérifie la cohérence de la TVA du dernier mois : chiffre d'affaires du mois, charges, déclarations TVA en attente ou en retard. Signale toute incohérence entre l'activité et les déclarations, et les justificatifs à réclamer." },
  { domaine: "Production", nom: "Comptes d'attente à apurer", portee: "PORTEFEUILLE", frequence: "MENSUELLE", consignes: "Liste les écritures restées en compte d'attente (471) et les paiements sans pièce. Pour chacune, propose l'imputation la plus probable d'après le libellé et le message à envoyer au client pour obtenir la pièce." },
  { domaine: "Production", nom: "Doublons et saisies suspectes", portee: "DOSSIER", frequence: "MANUELLE", consignes: "Repère les écritures probablement saisies deux fois (même montant, même tiers, dates proches), les montants ronds inhabituels et les écritures passées le week-end. Classe-les par niveau de doute, sans rien conclure sans pièce." },
  { domaine: "Production", nom: "Rapprochement bancaire commenté", portee: "DOSSIER", frequence: "MENSUELLE", consignes: "Compare les mouvements bancaires du mois aux factures clients et fournisseurs en attente. Indique ce qui semble lettrable, ce qui reste inexpliqué, et les questions à poser au client." },
  // Clôture
  { domaine: "Clôture", nom: "Lettre de fin d'exercice au client", portee: "DOSSIER", frequence: "MANUELLE", consignes: "Rédige un courrier au dirigeant pour préparer la clôture annuelle : rappelle les demandes encore ouvertes, les pièces à fournir (inventaire, relevés au 31/12, factures non parvenues), les échéances fiscales à venir. Ton courtois et concret." },
  { domaine: "Clôture", nom: "Charges à payer et produits à recevoir", portee: "DOSSIER", frequence: "MANUELLE", consignes: "D'après les charges récurrentes des mois précédents, identifie celles qui manquent sur la fin d'exercice (loyer, électricité, téléphone, honoraires, abonnements) et propose les écritures de régularisation à valider, avec leur justification." },
  { domaine: "Clôture", nom: "Note de synthèse des comptes annuels", portee: "DOSSIER", frequence: "MANUELLE", consignes: "Rédige une note de 1 page pour le dirigeant : chiffre d'affaires, marge, résultat et trésorerie comparés à l'exercice précédent, trois faits marquants, deux points de vigilance et une recommandation." },
  // Fiscal et social
  { domaine: "Fiscal et social", nom: "Calendrier fiscal du mois", portee: "CABINET", frequence: "MENSUELLE", consignes: "Dresse la liste des déclarations du mois pour tous les dossiers (TVA, retenues, CFCE, cotisations), classées par date limite, en signalant celles qui ne sont pas préparées et les dossiers déjà en retard." },
  { domaine: "Fiscal et social", nom: "Cohérence paie et déclarations sociales", portee: "DOSSIER", frequence: "MENSUELLE", consignes: "Compare la masse salariale comptabilisée aux cotisations IPRES et CSS et aux retenues sur salaires. Signale les écarts, les mois manquants et les écritures de paie à régulariser." },
  // Audit
  { domaine: "Audit", nom: "Préparation de la circularisation", portee: "DOSSIER", frequence: "MANUELLE", consignes: "Propose la liste des tiers à circulariser (banques, principaux clients et fournisseurs) d'après les soldes, avec le seuil retenu et la justification de chaque choix, puis le message d'accompagnement." },
  { domaine: "Audit", nom: "Points d'attention pour le rapport", portee: "DOSSIER", frequence: "MANUELLE", consignes: "D'après les écritures, les demandes et les échanges, liste les éléments qui pourraient affecter l'opinion (continuité d'exploitation, litiges, soldes non justifiés, comptes d'attente) et les diligences restant à faire." },
  // Pilotage et relation client
  { domaine: "Pilotage", nom: "Revue des dossiers à risque", portee: "CABINET", frequence: "MANUELLE", consignes: "Classe les dossiers qui demandent une attention cette semaine : déclarations proches ou en retard, demandes en retard, honoraires impayés, écritures à valider. Pour chacun, propose la prochaine action et qui devrait s'en charger." },
  { domaine: "Pilotage", nom: "Relance des honoraires impayés", portee: "CABINET", frequence: "MENSUELLE", consignes: "Liste les factures d'honoraires échues par client et ancienneté, puis rédige pour chacun un message de relance adapté (cordial à moins de 30 jours, ferme au-delà de 60 jours)." },
  { domaine: "Conseil", nom: "Opportunités de mission", portee: "PORTEFEUILLE", frequence: "MENSUELLE", consignes: "Pour ce dossier, repère les opportunités de mission complémentaire justifiées par les chiffres (paie si charges de personnel sans mission paie, conseil si résultat en baisse, prévisionnel si croissance forte…). Ne propose rien que le contexte ne justifie pas." },
  { domaine: "Conseil", nom: "Alerte trésorerie", portee: "PORTEFEUILLE", frequence: "MENSUELLE", consignes: "D'après les encaissements et décaissements récents et les factures en attente, signale les dossiers dont la trésorerie risque de devenir négative dans les deux prochains mois, et propose le message à adresser au dirigeant." },
  { domaine: "Conseil", nom: "Préparation du rendez-vous annuel", portee: "DOSSIER", frequence: "MANUELLE", consignes: "Prépare l'entretien annuel avec le dirigeant : chiffres clés, évolution, questions à poser sur ses projets (embauches, investissements, financement), missions à proposer et documents à demander." },
];

export const DOMAINES_AGENTS = [...new Set(BIBLIOTHEQUE_AGENTS.map((m) => m.domaine))];
