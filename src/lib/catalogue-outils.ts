// Catalogue public des outils de Cabinet 360 : les 12 modules et leurs outils,
// repris du guide de l'utilisateur (src : guide, contenu.py). Généré, ne pas éditer à la main.

export type Outil = { nom: string; sert: string; usage: string };
export type ModuleOutils = { titre: string; couleur: string; intro: string; outils: Outil[] };

export const MODULES_OUTILS: ModuleOutils[] = [
  {
    "titre": "Pilotage du cabinet",
    "couleur": "#006B3F",
    "intro": "Le pilotage quotidien : ce qui arrive, ce qui presse, la supervision de l'équipe et la qualité du cabinet.",
    "outils": [
      {
        "nom": "Boîte de réception",
        "sert": "Rassemble les travaux, validations, revues et anomalies enregistrés dans le cabinet qui attendent une action.",
        "usage": "Ouvrez-la en début de journée : chaque élément renvoie vers l'écran où il se traite."
      },
      {
        "nom": "Hub des modules",
        "sert": "La page d'accueil après connexion : accès à tous les modules et rappel des prochaines échéances fiscales.",
        "usage": "Servez-vous-en comme d'un tableau de bord de départ."
      },
      {
        "nom": "Cockpit EMOA",
        "sert": "Point d'entrée régional qui relie le portefeuille, les missions, la clôture, les encaissements et les fonctions propres à chaque pays.",
        "usage": "Utile aux cabinets présents dans plusieurs États : clôture guidée, rapprochements, prévision de trésorerie, conformité et paiements par pays."
      },
      {
        "nom": "Agenda partagé",
        "sert": "Les réunions et rendez-vous de l'équipe, avec notes et compte rendu de chaque réunion.",
        "usage": "Créez une réunion, invitez les participants, rédigez le compte rendu dans la fiche."
      },
      {
        "nom": "Supervision Live",
        "sert": "Le fil des actions effectuées dans le cabinet : dossiers, factures, saisies, validations.",
        "usage": "Pour l'associé ou le chef de mission qui veut savoir qui a fait quoi, et quand."
      },
      {
        "nom": "Qualité du cabinet",
        "sert": "Les risques, revues, déficiences et actions correctives du cabinet, suivis dans le temps.",
        "usage": "Préparez le contrôle qualité de l'Ordre : chaque déficience a son action corrective et son responsable."
      },
      {
        "nom": "Rapport mensuel",
        "sert": "Le rapport de pilotage du mois : facturation, encaissements, charge de l'équipe et dérives budgétaires.",
        "usage": "À lire en réunion d'associés chaque début de mois."
      },
      {
        "nom": "Ma journée (application mobile)",
        "sert": "L'application des collaborateurs sur téléphone : ce qui presse, les e-mails à traiter, les rendez-vous du jour et le scan d'une pièce directement dans le dossier du client.",
        "usage": "Installez-la depuis le téléphone (bouton « Installer » ou « Sur l'écran d'accueil ») : l'icône ouvre directement votre journée."
      }
    ]
  },
  {
    "titre": "Clients & relation",
    "couleur": "#0E7490",
    "intro": "Tout ce qui touche au client : sa fiche, ce qu'on lui demande, son espace et la conversation avec lui.",
    "outils": [
      {
        "nom": "Clients (CRM 360°)",
        "sert": "Le portefeuille : une fiche par dossier avec identité légale (NINEA, RCCM, forme juridique, effectif, régime), contacts, missions, factures, documents, portail et conversation.",
        "usage": "Créez un dossier avec « Nouveau dossier », complétez la forme juridique et l'effectif (ils servent au commissariat aux comptes et à la fiscalité), puis réglez le segment du portail (TPE, PME ou grande entreprise)."
      },
      {
        "nom": "Messagerie",
        "sert": "La messagerie du cabinet : canaux d'équipe ouverts ou privés, messages directs, et une conversation par client partagée avec son portail.",
        "usage": "Écrivez avec @ pour mentionner un collègue, joignez des fichiers, passez en « note interne » pour un commentaire que le client ne verra jamais. Le bouton Visio lance une visioconférence ; le bouton Assistant résume la conversation, propose une réponse ou crée une tâche."
      },
      {
        "nom": "Demandes aux clients",
        "sert": "La liste de demandes vivante : ce que le cabinet attend de chaque client (pièces, informations), avec échéance, réponse du client, contrôle et relances.",
        "usage": "Choisissez un client, puis envoyez une demande unique ou tout un modèle de mission (audit légal, clôture annuelle, déclarations fiscales). Le client répond depuis l'onglet « Demandes » de son espace ; validez la réponse ou demandez un complément."
      },
      {
        "nom": "Portail TPE / Client",
        "sert": "Un aperçu de ce que voit un client TPE sur son espace.",
        "usage": "Montrez-le à un client pour lui expliquer son portail."
      },
      {
        "nom": "Onboarding des clients",
        "sert": "La création d'un nouveau dossier client en trois étapes, vigilance comprise.",
        "usage": "Suivez les étapes : identité, contacts, vérifications."
      },
      {
        "nom": "Boîte mail de l'équipe",
        "sert": "Les e-mails des clients arrivent rattachés à leur dossier, classés (pièces, fiscal, honoraires, rendez-vous, juridique) et signalés s'ils sont urgents.",
        "usage": "Attribuez chaque message à un collaborateur et suivez-le jusqu'à « traité » : plus aucun e-mail ne se perd dans une boîte personnelle."
      }
    ]
  },
  {
    "titre": "Missions & honoraires",
    "couleur": "#1E3A5F",
    "intro": "Vendre, suivre et facturer les missions : propositions, temps, encours, lettres de mission, factures.",
    "outils": [
      {
        "nom": "Missions & Tâches",
        "sert": "Les missions de chaque dossier, leurs tâches, leur planning, leur budget et leurs avenants.",
        "usage": "Créez une mission, appliquez le modèle de tâches de son type en un clic, affectez les collaborateurs et suivez boni / mali et rentabilité."
      },
      {
        "nom": "Suivi des Temps & Rentabilité",
        "sert": "La saisie des heures par mission et par collaborateur, base de la rentabilité et de la facturation du hors-forfait.",
        "usage": "Saisissez vos heures chaque jour sur la bonne mission ; le chef de mission les valide."
      },
      {
        "nom": "Opportunités de missions",
        "sert": "Repère dans les données que le cabinet tient déjà les besoins que les clients n'ont pas encore exprimés : commissariat aux comptes, financement, régime fiscal, etc.",
        "usage": "Chaque opportunité cite les chiffres qui la justifient et l'argument à présenter ; un clic la transforme en mission en brouillon."
      },
      {
        "nom": "Appels d'offres",
        "sert": "De l'avis à la soumission : décision d'y aller ou non, pièces à jour, offre technique et financière, suivi des résultats.",
        "usage": "Collez ou déposez l'avis : l'IA en extrait l'acheteur, la date limite, les pièces et les profils. Consultez le score de décision, complétez l'offre financière, faites rédiger l'offre technique puis exportez-la en Word. La « Bibliothèque » conserve attestations, références et CV."
      },
      {
        "nom": "Propositions en ligne",
        "sert": "La proposition commerciale que le client accepte en ligne, et les abonnements de facturation qui en naissent.",
        "usage": "Composez la proposition à partir du catalogue de prestations, envoyez le lien au client. À l'acceptation, la lettre de mission signée, la mission et les abonnements se créent seuls ; les factures récurrentes arrivent en brouillon à chaque échéance."
      },
      {
        "nom": "Lettres de Mission",
        "sert": "La rédaction, l'envoi et la signature des lettres de mission.",
        "usage": "Partez d'un modèle, complétez honoraires et périmètre, envoyez pour signature et suivez l'état de chaque lettre."
      },
      {
        "nom": "Facturation & Honoraires",
        "sert": "Les factures d'honoraires, leurs encaissements et les relances des impayés.",
        "usage": "Créez une facture : la numérotation est continue et les mentions légales du cabinet (raison sociale, NINEA, RCCM, adresse) sont reprises. Suivez les relances dans l'onglet dédié."
      },
      {
        "nom": "Encours et budgets",
        "sert": "Le travail fait et pas encore facturé, classé par ancienneté, et les missions dont le budget se consomme plus vite que le temps.",
        "usage": "Filtrez « À facturer » ou « Avec alerte », puis cliquez sur « Facturer » : la facture est préparée en brouillon et les heures sortent de l'encours."
      },
      {
        "nom": "Signature électronique",
        "sert": "Fait signer lettres de mission, états financiers et procès-verbaux à distance, avec un code de vérification envoyé par e-mail au signataire.",
        "usage": "Choisissez le document du dossier, indiquez le signataire et envoyez : le document est scellé, et chaque signature garde son dossier de preuve."
      }
    ]
  },
  {
    "titre": "Agents IA",
    "couleur": "#18181B",
    "intro": "Les agents qui travaillent sur tous les dossiers, le collègue IA, l'assistant et le réglage de l'IA du cabinet.",
    "outils": [
      {
        "nom": "Équipe d'agents IA",
        "sert": "Tous les agents du cabinet au même endroit, la santé de chaque dossier (une note de tenue et ce qui bloque) et le journal de ce que les agents ont fait.",
        "usage": "Commencez la semaine ici : traitez les dossiers « en retard », puis « à surveiller ». Le bouton de clôture lance l'agent de clôture du mois écoulé sur tous les dossiers."
      },
      {
        "nom": "Collègue IA",
        "sert": "Un assistant qui connaît vos dossiers : écritures, échéances, demandes, réunions et messages.",
        "usage": "Choisissez un dossier (ou « tout le cabinet ») et posez votre question, ou utilisez un raccourci : préparer le rendez-vous, faire le point au client, mes priorités."
      },
      {
        "nom": "Agent de clôture mensuelle",
        "sert": "La revue de clôture d'un mois pour un dossier : ce qui bloque, les écritures de fin de mois proposées et les écarts à faire expliquer.",
        "usage": "Choisissez le dossier et le mois, lancez l'agent (avec ou sans synthèse IA), cochez les écritures à retenir et créez-les en brouillon."
      },
      {
        "nom": "Agent de pointage",
        "sert": "Rapproche un échantillon d'écritures des pièces lues dans la GED : justifiée, avec écart ou sans pièce.",
        "usage": "Choisissez le dossier, l'exercice, le seuil des éléments clés et la taille de l'échantillon, puis « Pointer ». Un bouton crée les demandes de pièces manquantes au client."
      },
      {
        "nom": "Agent risques d'audit",
        "sert": "Propose les risques d'anomalies significatives par assertion et les procédures en réponse, à partir du score des écritures, des ratios et de l'état du dossier.",
        "usage": "Choisissez le dossier et l'exercice audité, lancez l'analyse et reprenez les risques retenus dans votre planification."
      },
      {
        "nom": "Agents personnalisés",
        "sert": "Les agents écrits par le cabinet en langage courant, avec ses méthodes et ses contrôles.",
        "usage": "Partez d'un modèle ou écrivez vos consignes comme pour un collaborateur, choisissez la portée (un dossier, tout le portefeuille, le cabinet) et le déclenchement (manuel ou mensuel), puis lancez."
      },
      {
        "nom": "Assistant IA Expert",
        "sert": "Un assistant spécialisé en droit OHADA et en SYSCOHADA : questions, explications, rédaction d'actes.",
        "usage": "Posez votre question en français, comme à un confrère ; demandez les sources."
      },
      {
        "nom": "Nexus-Go (Vocal IA)",
        "sert": "L'assistant à la voix, qui connaît le contexte du cabinet : missions actives, clients, obligations.",
        "usage": "Parlez ou choisissez une question proposée (avancement des missions, calcul de l'IS, obligations LCB-FT…)."
      },
      {
        "nom": "IA : niveau et crédits",
        "sert": "Le niveau d'IA du cabinet (Économique, Équilibré, Premium), les crédits du mois, la consommation par fonction et l'achat de packs.",
        "usage": "L'administrateur choisit le niveau ; tout le monde voit le solde. Commandez un pack si les crédits inclus ne suffisent pas."
      },
      {
        "nom": "Règles permanentes du cabinet",
        "sert": "Vos méthodes, seuils, conventions d'imputation et façons d'écrire aux clients, appliqués par tous les agents et le collègue IA à chaque réponse.",
        "usage": "Écrivez-les une fois dans IA : niveau et crédits, ou retenez une règle d'un clic depuis le collègue IA."
      }
    ]
  },
  {
    "titre": "Production comptable",
    "couleur": "#14532D",
    "intro": "La production des comptes : poste de travail, imputations, revue analytique, banque, GED.",
    "outils": [
      {
        "nom": "Cockpit 360 Client",
        "sert": "La vue d'ensemble d'un dossier : santé financière, actions prioritaires, échéancier fiscal, trésorerie.",
        "usage": "Ouvrez-le avant un rendez-vous client pour avoir l'essentiel sous les yeux."
      },
      {
        "nom": "Production & Révision",
        "sert": "Le poste de travail du collaborateur : dossiers, écritures à traiter, avancement de chaque période.",
        "usage": "Sélectionnez le dossier et la période, traitez les écritures en attente, puis passez aux contrôles de révision."
      },
      {
        "nom": "Revue des imputations",
        "sert": "La validation ou la correction des écritures proposées ; chaque décision est retenue pour le dossier.",
        "usage": "Corrigez les comptes directement dans la ligne puis validez. « Proposer avec l'IA » suggère un compte pour les lignes restées en attente (471) ; « Imputations apprises » montre ce que le cabinet a enseigné à l'application et permet d'oublier une règle fausse."
      },
      {
        "nom": "Revue analytique IA",
        "sert": "La comparaison de deux balances, cycle par cycle, avec commentaires, risques, travaux et questions au client rédigés par l'IA.",
        "usage": "Choisissez le dossier et les deux balances. « Calculer » donne les chiffres sans IA ; « Calculer et rédiger avec l'IA » ajoute le texte. Corrigez, enregistrez, puis « Marquer comme relue »."
      },
      {
        "nom": "Banque & Lettrage",
        "sert": "L'import des relevés bancaires et le lettrage des encaissements avec les factures ouvertes.",
        "usage": "Importez le relevé, puis associez chaque encaissement à la facture qu'il règle."
      },
      {
        "nom": "GED Intelligente",
        "sert": "Toutes les pièces des dossiers : dépôt, lecture par reconnaissance de caractères, classement, recherche, génération de documents.",
        "usage": "Déposez les documents ; les données utiles sont extraites. Utilisez « Génération » pour produire des documents à partir de modèles."
      },
      {
        "nom": "Rapport Santé PDF",
        "sert": "Un score de santé du dossier, calculé sur les données réellement enregistrées, et un rapport PDF à remettre au client.",
        "usage": "Générez le rapport avant un entretien annuel ou une demande de financement."
      },
      {
        "nom": "Relevés bancaires des dossiers",
        "sert": "Transforme le relevé exporté de la banque (MT940, Excel ou CSV) en écritures proposées et justifiées, en reprenant les imputations déjà validées par le cabinet.",
        "usage": "Déposez le relevé, vérifiez l'aperçu et le contrôle des soldes, importez : un relevé déposé deux fois n'ajoute rien."
      },
      {
        "nom": "Associations & ONG (SYCEBNL)",
        "sert": "Tenir les associations, ONG, fondations et projets selon le système comptable OHADA des entités à but non lucratif : projets et conventions, budget contre réalisé par rubrique, fonds affectés, registre des donateurs.",
        "usage": "Passez le client en SYCEBNL, créez ses projets avec leur budget, rattachez les dépenses aux rubriques et inscrivez chaque don au registre ; le rapport au bailleur s'imprime depuis le projet."
      },
      {
        "nom": "Secteur public & entreprises publiques",
        "sert": "Suivre les établissements publics, agences, sociétés nationales et sociétés à participation publique majoritaire : gouvernance selon la loi 2022-08, recommandations des organes de contrôle, programme du commissaire aux comptes, exécution du budget en comptabilité publique et comptabilité des matières.",
        "usage": "Indiquez la catégorie du client et sa tutelle, remplissez la fiche de gouvernance, inscrivez les recommandations reçues ; pour un établissement ou une agence, saisissez le budget puis suivez chaque dépense de l'engagement au paiement."
      },
      {
        "nom": "Formes juridiques, GIE & coopératives",
        "sert": "Faire piloter chaque dossier par sa forme juridique : référentiel, imposition (option pour l'IS des GIE et sociétés de personnes), obligations ; registre des membres et des parts, répartition du résultat d'un GIE, ristournes d'une coopérative, registre de l'entreprenant et CGU, délai d'une succursale.",
        "usage": "Choisissez le client et sa forme juridique : les onglets utiles apparaissent. Inscrivez les membres, calculez puis validez l'affectation du résultat ; pour un entreprenant, tenez le registre des recettes et des achats et suivez la CGU et son seuil."
      },
      {
        "nom": "Secteur public & entreprises publiques",
        "sert": "Suivre les établissements publics, agences, sociétés nationales et sociétés à participation publique majoritaire : gouvernance selon la loi 2022-08, recommandations des organes de contrôle, programme du commissaire aux comptes, exécution du budget en comptabilité publique et comptabilité des matières.",
        "usage": "Indiquez la catégorie du client et sa tutelle, remplissez la fiche de gouvernance, inscrivez les recommandations reçues ; pour un établissement ou une agence, saisissez le budget puis suivez chaque dépense de l'engagement au paiement."
      }
    ]
  },
  {
    "titre": "Clôture & états financiers",
    "couleur": "#334155",
    "intro": "Les clôtures mensuelles et annuelles, la liasse et les états financiers SYSCOHADA.",
    "outils": [
      {
        "nom": "Clôture mensuelle",
        "sert": "Le suivi de la clôture de chaque mois et le verrouillage des périodes.",
        "usage": "Vérifiez les points de contrôle de la période, puis verrouillez-la : plus aucune écriture ni import n'y entre."
      },
      {
        "nom": "Clôture annuelle",
        "sert": "La clôture de l'exercice : responsables, pièces justificatives, rapprochements, contrôles et verrouillage des douze périodes.",
        "usage": "Cochez chaque étape à mesure ; une fois l'exercice verrouillé, aucune écriture ne peut plus y entrer."
      },
      {
        "nom": "Liasse Fiscale Auto",
        "sert": "Les états financiers du système normal et la liasse, produits à partir des écritures et de la balance.",
        "usage": "Vérifiez la correspondance balance → liasse, le bouclage et le validateur de cohérence, puis exportez."
      },
      {
        "nom": "États Financiers SYSCOHADA",
        "sert": "Bilan, compte de résultat et tableau des flux de trésorerie du SYSCOHADA révisé.",
        "usage": "Importez la balance (CSV, Excel ou scan lu par l'IA) dans « Import balance », puis consultez chaque état."
      }
    ]
  },
  {
    "titre": "Fiscalité, paie & social",
    "couleur": "#5B21B6",
    "intro": "Les obligations fiscales, la sentinelle, la facture électronique, la paie et la doctrine OHADA.",
    "outils": [
      {
        "nom": "Fiscalité & Simulateur",
        "sert": "Les obligations fiscales de chaque dossier et les déclarations préparées par le cabinet, avec les simulateurs (IS, TVA, loi de finances…).",
        "usage": "Consultez les échéances, préparez la déclaration, puis déposez-la sur le portail fiscal officiel."
      },
      {
        "nom": "Sentinelle fiscale",
        "sert": "Ce qu'un contrôle relèverait dans les dossiers, repéré avant lui : déclarations en retard, seuil de la CGU, ventes sans TVA, encaissements mobile money non comptabilisés, charges sans pièce.",
        "usage": "Triez par score de risque et traitez d'abord les dossiers en rouge ; chaque alerte indique le chiffre qui la déclenche."
      },
      {
        "nom": "Factures électroniques reçues",
        "sert": "Lit les factures électroniques au format XML (UBL 2.1) et les transforme en écritures d'achat ou de vente en brouillon.",
        "usage": "Choisissez le dossier et le sens (achats ou ventes), déposez les fichiers XML, vérifiez la lecture, puis enregistrez."
      },
      {
        "nom": "Radar Fiscal IA",
        "sert": "L'analyse de l'impact d'un nouveau texte (loi, décret, circulaire) sur le portefeuille du cabinet.",
        "usage": "Collez le texte repéré : l'IA résume son impact potentiel sur vos dossiers réels."
      },
      {
        "nom": "Paie & Social (SN)",
        "sert": "Les bulletins de paie, les contrôles d'anomalies, le cadrage avec la comptabilité, les indemnités et les déclarations sociales.",
        "usage": "Saisissez les éléments variables du mois, lancez le calcul, contrôlez les anomalies, puis éditez les bulletins."
      },
      {
        "nom": "Bibliothèque OHADA",
        "sert": "Les textes, la jurisprudence et les clauses types du cabinet, avec leur statut de validité.",
        "usage": "Cherchez un article ou une clause, et réutilisez-la dans vos actes."
      },
      {
        "nom": "Assistant fiscal sourcé",
        "sert": "Répond aux questions fiscales et juridiques uniquement à partir des textes de la base du cabinet, en citant le passage exact de chaque affirmation.",
        "usage": "Déposez vos textes de référence (CGI, Actes uniformes, conventions, circulaires), puis posez la question : sans texte pertinent, l'assistant le dit."
      },
      {
        "nom": "Espace salarié",
        "sert": "Chaque salarié reçoit un lien personnel : ses bulletins validés, un relevé de salaires imprimable et ses demandes (congé, attestation, correction, avance).",
        "usage": "Ouvrez l'accès des salariés d'un dossier, envoyez le lien par e-mail ou WhatsApp, et traitez leurs demandes au même endroit."
      }
    ]
  },
  {
    "titre": "Audit & commissariat aux comptes",
    "couleur": "#7F1D1D",
    "intro": "Les missions d'audit et de commissariat aux comptes, de l'analyse des écritures à la conformité.",
    "outils": [
      {
        "nom": "Audit & CAC (FEC)",
        "sert": "La détection d'anomalies sur les transactions et les écritures : écritures du dimanche, montants ronds, montants atypiques ; et les outils de la suite CAC (dossier de travail, circularisation, rapports, Benford, JET).",
        "usage": "Lancez une analyse sur un dossier, examinez chaque alerte et documentez votre conclusion dans le dossier de travail."
      },
      {
        "nom": "Commissariat aux comptes",
        "sert": "Les mandats de CAC du cabinet, leurs échéances, les sociétés tenues d'en nommer un, les seuils de signification et l'échantillonnage.",
        "usage": "Le détecteur liste les sociétés concernées ; créez le mandat, suivez les dates de l'AG et des rapports, calculez les seuils (ISA 320) et tirez un échantillon."
      },
      {
        "nom": "Audit Légal IA",
        "sert": "La détection des anomalies comptables significatives (caisse créditrice, écritures suspectes) dans le fichier des écritures.",
        "usage": "Déposez le grand livre (Excel ou CSV) : chaque écriture suspecte est listée avec la règle qui l'a signalée."
      },
      {
        "nom": "Score de risque des écritures",
        "sert": "Note 100 % des écritures de l'exercice selon des indicateurs explicables et montre, par cycle, où se concentre le risque.",
        "usage": "Choisissez le dossier et l'exercice (ou importez un FEC), indiquez si besoin le seuil de signification, puis cliquez sur une ligne de la carte de chaleur pour filtrer."
      },
      {
        "nom": "Inventaires physiques",
        "sert": "Le comptage des immobilisations ou des stocks sur le terrain, depuis un téléphone, même sans réseau, et le rapprochement avec la liste théorique.",
        "usage": "Créez une campagne, importez la liste théorique, partagez l'écran de comptage aux équipes (scan des codes-barres, photo, état), puis lancez le rapprochement et appliquez les sorties validées."
      },
      {
        "nom": "KYC & LCB-FT",
        "sert": "La vigilance sur chaque client : identifiants OHADA, statut de vérification, criblage, bénéficiaires effectifs, carte des risques.",
        "usage": "Complétez le dossier KYC à l'ouverture de chaque client et revoyez-le à chaque changement important."
      },
      {
        "nom": "Gouvernance & AG",
        "sert": "Le secrétariat juridique conforme à l'AUSCGIE : assemblées, procès-verbaux, carte des risques de gouvernance.",
        "usage": "Préparez convocations et procès-verbaux de l'AG annuelle à partir des comptes du dossier."
      },
      {
        "nom": "Confirmations externes",
        "sert": "Envoie les demandes de confirmation aux banques, clients, fournisseurs et avocats ; chaque tiers répond en ligne et sa réponse arrive directement au cabinet, scellée.",
        "usage": "Listez les tiers et la date d'arrêté ; le solde attendu est calculé à partir des écritures, les relances partent toutes seules."
      },
      {
        "nom": "Pièces liées aux écritures",
        "sert": "Relie chaque écriture importante au document qui la justifie et rapproche le montant de la pièce du montant comptabilisé.",
        "usage": "Choisissez un compte et un exercice, reliez les pièces : la couverture et les écarts s'affichent aussitôt."
      },
      {
        "nom": "Contrôle des états et annexes",
        "sert": "Passe la balance au crible avant signature (équilibre, soldes anormaux, comptes d'attente, amortissements, TVA, charges sociales) et liste les informations d'annexe exigées.",
        "usage": "Choisissez le dossier et la date d'arrêté, traitez les points bloquants, cochez chaque information d'annexe rédigée."
      }
    ]
  },
  {
    "titre": "Grandes entreprises & groupes",
    "couleur": "#0F3B5F",
    "intro": "Les outils des grandes comptabilités : consolidation, audit de groupe, analytique, devises.",
    "outils": [
      {
        "nom": "Consolidation SYSCOHADA",
        "sert": "La consolidation des groupes selon l'AUDCIF : périmètre, balances des entités, éliminations, écart d'acquisition.",
        "usage": "Créez le groupe et ses entités, importez leurs balances, puis passez les éliminations."
      },
      {
        "nom": "Audit de groupe (ISA 600)",
        "sert": "Le plan d'audit d'un groupe : seuil du groupe, composantes significatives, seuils de composante, étendue des travaux et instructions.",
        "usage": "Reprenez les composantes d'une consolidation ou saisissez-les, choisissez le référentiel (CA, actif ou résultat), calculez, puis copiez les instructions de chaque composante significative."
      },
      {
        "nom": "Comptabilité analytique",
        "sert": "Sections homogènes, clés de répartition et prestations réciproques, calculées sur la balance du client : coût des unités d'œuvre et résultat par activité.",
        "usage": "Choisissez le dossier, partez d'un modèle (industrie, commerce, services), adaptez sections et clés, puis calculez."
      },
      {
        "nom": "Hub Multi-Devises",
        "sert": "La gestion du risque de change et la conversion entre devises.",
        "usage": "Pour les clients qui importent ou exportent hors zone franc."
      }
    ]
  },
  {
    "titre": "Conseil & stratégie",
    "couleur": "#0F5257",
    "intro": "Les missions de conseil tirées des données du cabinet : comparaison sectorielle, business plan, valorisation.",
    "outils": [
      {
        "nom": "Benchmark sectoriel",
        "sert": "Compare un dossier aux autres dossiers du cabinet du même secteur : marge brute, personnel, charges externes, résultat.",
        "usage": "Choisissez le dossier et l'exercice ; lisez la position du dossier entre le quart inférieur, la médiane et le quart supérieur."
      },
      {
        "nom": "Business Plan & Stratégie",
        "sert": "Le business plan et le modèle financier d'un client : analyse du marché, projections financières sur cinq ans, valorisation.",
        "usage": "Complétez chaque partie avec le dirigeant ; « Rédiger un projet via IA » propose une première version des parties rédigées."
      },
      {
        "nom": "Valorisation & M&A",
        "sert": "L'évaluation d'entreprise multicritères et la préparation d'une transmission.",
        "usage": "Renseignez chiffre d'affaires, résultat et paramètres, puis lancez le calcul : la valeur d'entreprise s'affiche par méthode."
      },
      {
        "nom": "Simulateur Zone Franche",
        "sert": "Le calcul des avantages fiscaux et douaniers d'une implantation en zone franche en Afrique de l'Ouest et du Centre.",
        "usage": "Renseignez l'activité et les volumes ; comparez avec le régime de droit commun."
      },
      {
        "nom": "Prévisions à trois états",
        "sert": "Compte de résultat, trésorerie et bilan prévisionnels reliés, mois par mois, avec scénarios « et si » (embauche, investissement, emprunt, délai client).",
        "usage": "Partez de la base tirée des écritures, modifiez les hypothèses, enregistrez plusieurs scénarios et comparez-les avec le client."
      }
    ]
  },
  {
    "titre": "TPE, mobile money & fintech",
    "couleur": "#9A4A0B",
    "intro": "Les petits dossiers tenus sans y perdre sa marge : pièces par WhatsApp, Wave, Orange Money, crédit.",
    "outils": [
      {
        "nom": "Abonnés TPE",
        "sert": "Le suivi des abonnés TPE et informels : flux WhatsApp, scores de crédit, attestations.",
        "usage": "Repérez les abonnés inactifs ou en retard de pièces."
      },
      {
        "nom": "Statut Entreprenant",
        "sert": "L'accompagnement des acteurs de l'informel vers le statut d'entreprenant de l'Acte uniforme.",
        "usage": "Vérifiez l'éligibilité, expliquez les obligations allégées, suivez la formalisation."
      },
      {
        "nom": "Usine Traitement IA",
        "sert": "La transformation des messages et notes vocales WhatsApp des TPE en écritures comptables proposées.",
        "usage": "Validez ou rejetez chaque écriture proposée."
      },
      {
        "nom": "Hub WhatsApp Bot",
        "sert": "Les conversations clients synchronisées par l'API WhatsApp Business.",
        "usage": "Suivez les échanges et les pièces reçues par WhatsApp."
      },
      {
        "nom": "Mobile Money",
        "sert": "L'historique et la synchronisation des flux Wave, Orange Money et MTN MoMo des clients.",
        "usage": "Consultez les transactions par client et par opérateur."
      },
      {
        "nom": "Import relevé Wave / OM",
        "sert": "L'import du relevé Wave Business ou Orange Money d'une TPE : chaque mouvement devient une écriture proposée et justifiée.",
        "usage": "Choisissez le client, déposez le fichier exporté, lancez l'import. Les doublons sont ignorés si le relevé est réimporté."
      },
      {
        "nom": "Pièces à réclamer",
        "sert": "Les paiements sans justificatif, client par client, avec la relance WhatsApp déjà rédigée.",
        "usage": "Envoyez la relance en un clic ; marquez la pièce reçue, ou laissez le client la déposer sur son portail : la demande est levée d'elle-même."
      },
      {
        "nom": "Hub Paiements (Wave/OM)",
        "sert": "L'initiation de paiements Wave, Orange Money et MTN par les API des fournisseurs.",
        "usage": "Préparez le paiement, vérifiez bénéficiaire et montant, puis confirmez."
      },
      {
        "nom": "Dossier Crédit Auto",
        "sert": "La constitution d'un dossier de financement à partir des données comptables réelles du client.",
        "usage": "Sélectionnez le client : ratios, historique et pièces sont assemblés pour la banque."
      },
      {
        "nom": "Score Solvabilité IA",
        "sert": "Un score interne au cabinet, calculé sur les factures, le journal et les encaissements mobile money du client.",
        "usage": "À utiliser pour orienter un client vers un financement adapté."
      },
      {
        "nom": "Simulateur Douanier",
        "sert": "Le calcul des droits et taxes à acquitter à l'importation.",
        "usage": "Renseignez la marchandise, la valeur et l'origine ; le total des taxes s'affiche avec son détail."
      }
    ]
  },
  {
    "titre": "Plateforme, sécurité & migration",
    "couleur": "#3B2F63",
    "intro": "Démarrer et administrer : reprise des dossiers, API, sécurité, tarifs et programme partenaire.",
    "outils": [
      {
        "nom": "Migration (azô, Sage, Odoo)",
        "sert": "La reprise d'un dossier tenu sous azô, Sage, Odoo ou Excel : l'application reconstitue la balance de clôture et l'intègre au dossier.",
        "usage": "Déposez l'export des écritures ou le FEC, vérifiez la balance reconstituée, puis validez la reprise."
      },
      {
        "nom": "Developer Hub & API",
        "sert": "Les clés API et webhooks pour connecter vos outils à Cabinet 360.",
        "usage": "L'administrateur crée une clé par outil et la révoque dès qu'elle n'est plus utile."
      },
      {
        "nom": "Sécurité et confidentialité",
        "sert": "La page publique qui explique comment les données des cabinets et de leurs clients sont protégées.",
        "usage": "À transmettre à un client ou à un associé qui pose la question de la confidentialité."
      },
      {
        "nom": "Tarifs",
        "sert": "Trois offres : Gratuit (1 utilisateur, 3 dossiers ; sans limite de dossiers pour les cabinets inscrits à l'Ordre), Pro 10 000 et Gold avec agents IA 50 000 XOF par utilisateur et par mois (connexion IA comprise), paiement par Versus.",
        "usage": "À montrer aux clients PME et TPE que vous inscrivez, et à vos associés pour choisir le niveau de chaque utilisateur."
      },
      {
        "nom": "Programme partenaire",
        "sert": "Le programme qui reverse au cabinet 20 % de l'abonnement de chaque entreprise qu'il inscrit, chaque mois.",
        "usage": "Utilisez le simulateur pour estimer votre commission selon votre portefeuille."
      },
      {
        "nom": "Plan de l'application",
        "sert": "L'inventaire complet des 370 écrans, classés par rubrique, avec une recherche.",
        "usage": "Retrouvez n'importe quel écran par son nom, ici ou avec la recherche rapide (⌘K / Ctrl+K)."
      },
      {
        "nom": "Académie Cabinet 360",
        "sert": "Dix parcours de formation à l'application, trente leçons avec exercice dans les vrais écrans, un quiz par parcours et un certificat d'utilisateur.",
        "usage": "Chacun suit son avancement ; l'associé voit celui de l'équipe. Commencez par « Premiers pas », puis les parcours de votre métier."
      }
    ]
  }
];

export const NOMBRE_OUTILS = 91;
