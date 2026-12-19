// ─────────────────────────────────────────────────────────────────────────────
// Académie Cabinet 360 : les parcours de formation à l'application.
// Une seule source pour l'Académie en ligne et pour le cahier de formation PDF.
// Chaque leçon : un objectif, les gestes dans l'ordre, un exercice à faire dans
// l'application, ce qu'il faut retenir. Chaque parcours se termine par un quiz
// (80 % pour le valider) ; tous les parcours validés donnent le certificat.
// ─────────────────────────────────────────────────────────────────────────────

export type Lecon = { id: string; titre: string; minutes: number; objectif: string; etapes: string[]; exercice: { consigne: string; lien: string }; aRetenir: string[] };
export type Question = { question: string; options: string[]; bonne: number; explication: string };
export type Parcours = { id: string; numero: number; titre: string; couleur: string; pourQui: string; resume: string; lecons: Lecon[]; quiz: Question[] };

export const SEUIL_REUSSITE = 80;

export const PARCOURS: Parcours[] = [
  {
    id: "premiers-pas", numero: 1, titre: "Premiers pas dans Cabinet 360", couleur: "#006B3F", pourQui: "Tout le cabinet",
    resume: "Se repérer, trouver n'importe quel écran en deux secondes, comprendre les rôles et installer l'application sur son téléphone.",
    lecons: [
      { id: "pp-1", titre: "Se repérer : modules, barre latérale et recherche", minutes: 10,
        objectif: "Savoir où se trouve chaque grand domaine et ouvrir n'importe quel écran sans le chercher.",
        etapes: ["La barre latérale range les outils en douze modules, du pilotage du cabinet à la plateforme.", "La section de l'écran ouvert remonte en tête de la barre ; le champ de filtre ne garde que les rubriques qui correspondent.", "La recherche (⌘K sur Mac, Ctrl+K sur PC) trouve un écran, un client, une mission, une facture ou un document.", "Chaque rubrique ouvre un sous-menu en haut de l'écran avec ses pages voisines."],
        exercice: { consigne: "Ouvrez la recherche avec Ctrl+K, tapez « relevés » et ouvrez « Relevés bancaires des dossiers ». Revenez par la barre latérale.", lien: "/comptabilite/releves-bancaires" },
        aRetenir: ["Ctrl+K (ou ⌘K) ouvre tout.", "Le plan de l'application liste tous les écrans."] },
      { id: "pp-2", titre: "Les rôles et ce que chacun peut faire", minutes: 8,
        objectif: "Savoir qui peut valider, qui peut régler le cabinet et ce que voit un client.",
        etapes: ["L'administrateur règle le cabinet : utilisateurs, niveau d'IA, clés d'API, identité légale.", "L'expert et le collaborateur saisissent, valident et envoient.", "L'assistant consulte et prépare.", "Le client ne voit que son propre espace, par un lien personnel ; le salarié, son espace salarié."],
        exercice: { consigne: "Ouvrez « IA : niveau et crédits » et repérez ce qui est réservé à l'administrateur.", lien: "/settings/ai" },
        aRetenir: ["Rien n'est comptabilisé sans validation humaine.", "Un client ne voit jamais les dossiers d'un autre."] },
      { id: "pp-3", titre: "Ma journée, sur le téléphone", minutes: 7,
        objectif: "Installer Cabinet 360 sur son téléphone et y retrouver l'essentiel de la journée.",
        etapes: ["Ouvrez « Ma journée » sur le téléphone.", "Android : touchez « Installer ». iPhone : Partager puis « Sur l'écran d'accueil ».", "L'écran montre ce qui presse, vos e-mails à traiter, vos rendez-vous et un bouton pour photographier une pièce.", "Pour une pièce : choisissez le dossier, photographiez, la lecture automatique démarre."],
        exercice: { consigne: "Installez l'application sur votre téléphone, puis photographiez un reçu dans un dossier de test.", lien: "/mobile" },
        aRetenir: ["L'icône installée ouvre directement « Ma journée ».", "Une pièce photographiée suit le même chemin qu'un dépôt depuis l'ordinateur."] },
    ],
    quiz: [
      { question: "Quel raccourci ouvre la recherche de n'importe quel écran ou dossier ?", options: ["Ctrl+F", "Ctrl+K (⌘K sur Mac)", "Ctrl+P", "F5"], bonne: 1, explication: "Ctrl+K, ou ⌘K sur Mac, ouvre la recherche globale." },
      { question: "Qui règle le niveau d'IA du cabinet ?", options: ["Tout collaborateur", "L'assistant", "L'administrateur", "Le client"], bonne: 2, explication: "Le niveau d'IA, les clés d'API et l'identité du cabinet sont réservés à l'administrateur." },
      { question: "Une écriture proposée par l'IA entre-t-elle directement en comptabilité ?", options: ["Oui, si l'indice est élevé", "Non, un collaborateur la valide toujours", "Oui, le 5 du mois", "Seulement pour les TPE"], bonne: 1, explication: "Les écritures proposées arrivent en attente de validation." },
      { question: "Sur iPhone, comment installer « Ma journée » ?", options: ["Depuis l'App Store", "Partager puis « Sur l'écran d'accueil »", "Ce n'est pas possible", "En scannant un QR code obligatoire"], bonne: 1, explication: "Sur iPhone, l'installation passe par Partager › Sur l'écran d'accueil." },
      { question: "Combien de modules organisent la barre latérale ?", options: ["8", "10", "12", "20"], bonne: 2, explication: "Douze modules, du pilotage du cabinet à la plateforme." },
    ],
  },
  {
    id: "clients", numero: 2, titre: "Clients et relation", couleur: "#0E7490", pourQui: "Collaborateurs, chefs de mission",
    resume: "Ouvrir un dossier, demander des pièces qui reviennent vraiment, donner au client un espace sur son téléphone et tenir la boîte mail de l'équipe.",
    lecons: [
      { id: "cl-1", titre: "Créer et tenir le dossier client", minutes: 10,
        objectif: "Ouvrir un dossier complet, dont l'identité légale sert ensuite partout.",
        etapes: ["« Nouveau dossier » dans Clients (CRM 360°).", "Renseignez NINEA, RCCM, forme juridique et effectif : ils servent au commissariat aux comptes et à la fiscalité.", "Choisissez le segment du portail (TPE, PME, grande entreprise) : il règle ce que le client voit.", "Activez le portail et envoyez le lien au client."],
        exercice: { consigne: "Créez un dossier de test complet et activez son portail.", lien: "/clients" },
        aRetenir: ["Un dossier bien renseigné évite les ressaisies dans la liasse et les mandats."] },
      { id: "cl-2", titre: "Demandes aux clients et relances automatiques", minutes: 12,
        objectif: "Obtenir les pièces sans relancer à la main.",
        etapes: ["Dans Demandes aux clients, choisissez le dossier.", "Envoyez une demande unique ou un modèle de mission entier (clôture annuelle, audit légal, déclarations).", "Le client répond depuis l'onglet « Demandes » de son espace ; chaque réponse est contrôlée automatiquement.", "Les relances partent seules ; vous validez ou renvoyez « à revoir » avec un motif."],
        exercice: { consigne: "Envoyez le modèle « clôture annuelle » au dossier de test, puis répondez depuis son portail.", lien: "/demandes" },
        aRetenir: ["Une réponse « à revoir » revient au client avec votre motif."] },
      { id: "cl-3", titre: "L'espace client sur téléphone et les honoraires en un clic", minutes: 8,
        objectif: "Faire de l'espace client une application qui sert vraiment au client.",
        etapes: ["Le client ouvre son lien sur son téléphone et l'installe (bouton « Installer » ou écran d'accueil).", "Il photographie ses pièces, répond aux demandes, lit ses documents.", "Onglet Honoraires : il règle ses factures par Wave, Orange Money ou carte quand le paiement en ligne est activé.", "Il peut aussi interroger son espace depuis son propre assistant IA, en lecture seule."],
        exercice: { consigne: "Ouvrez le portail du dossier de test et parcourez l'onglet Honoraires.", lien: "/clients" },
        aRetenir: ["La facture passe « réglée » seulement quand l'opérateur confirme le paiement."] },
      { id: "cl-4", titre: "La boîte mail de l'équipe", minutes: 8,
        objectif: "Ne plus perdre un e-mail client dans une boîte personnelle.",
        etapes: ["« Relever et trier » : chaque e-mail est rattaché au dossier de l'expéditeur, classé et signalé s'il est urgent.", "« Je m'en occupe » vous l'attribue ; corrigez le dossier ou la catégorie si besoin.", "Marquez « Traité » une fois la réponse partie.", "Les filtres « Pour moi » et « Urgents » font la journée."],
        exercice: { consigne: "Ouvrez la boîte mail de l'équipe, attribuez-vous un message et marquez-le traité.", lien: "/emails" },
        aRetenir: ["Un e-mail d'un webmail (Gmail…) n'est rattaché que par l'adresse exacte du client."] },
    ],
    quiz: [
      { question: "Où le client répond-il aux demandes du cabinet ?", options: ["Par e-mail uniquement", "Dans l'onglet « Demandes » de son espace", "Par téléphone", "Dans la messagerie interne du cabinet"], bonne: 1, explication: "Le client répond depuis l'onglet Demandes de son espace, fichiers compris." },
      { question: "Que fait « Je m'en occupe » dans la boîte mail de l'équipe ?", options: ["Supprime le message", "Vous attribue le message et le passe en cours", "Répond automatiquement", "Transfère au client"], bonne: 1, explication: "Le message vous est attribué et passe « en cours »." },
      { question: "Quand une facture payée en ligne passe-t-elle « réglée » ?", options: ["Dès que le client clique", "Quand l'opérateur confirme le paiement", "À la fin du mois", "Quand le collaborateur la coche"], bonne: 1, explication: "Le statut est redemandé à l'opérateur avant de solder la facture." },
      { question: "À quoi sert le segment du portail (TPE, PME, grande entreprise) ?", options: ["Au tarif du cabinet", "À régler ce que le client voit et le vocabulaire employé", "À la TVA", "À rien"], bonne: 1, explication: "Le segment règle les modules et le vocabulaire de l'espace client." },
      { question: "Un e-mail d'une adresse Gmail inconnue est-il rattaché par le domaine ?", options: ["Oui", "Non, seulement par l'adresse exacte", "Oui, au premier client", "Il est supprimé"], bonne: 1, explication: "Les domaines de webmail ne servent jamais au rattachement." },
    ],
  },
  {
    id: "missions", numero: 3, titre: "Missions, signature et honoraires", couleur: "#1E3A5F", pourQui: "Associés, chefs de mission",
    resume: "De la proposition acceptée en ligne à la lettre de mission signée et à la facture payée.",
    lecons: [
      { id: "mi-1", titre: "Proposition en ligne et facturation récurrente", minutes: 12,
        objectif: "Faire accepter une proposition sans papier et laisser les factures se préparer seules.",
        etapes: ["Propositions en ligne : composez les lignes depuis le catalogue (ponctuel, mensuel, annuel).", "Le conseil tarifaire indique la fourchette pratiquée pour des dossiers comparables.", "Envoyez : le client lit et accepte en ligne ; la mission, la lettre de mission et l'abonnement sont créés.", "Les factures récurrentes se préparent à chaque échéance."],
        exercice: { consigne: "Préparez une proposition de tenue mensuelle pour le dossier de test et envoyez-la.", lien: "/commercial/propositions-en-ligne" },
        aRetenir: ["Une proposition acceptée crée mission, lettre de mission et facturation récurrente."] },
      { id: "mi-2", titre: "La signature électronique", minutes: 10,
        objectif: "Faire signer à distance un document avec vérification de l'identité par code.",
        etapes: ["Signature électronique : choisissez le dossier et le document, ou collez le texte.", "Indiquez le nom et l'e-mail du signataire, envoyez.", "Le signataire reçoit un lien, demande un code par e-mail, saisit son nom et signe.", "Suivez l'état ; chaque signature garde son dossier de preuve (date, adresse IP, sceau)."],
        exercice: { consigne: "Envoyez un texte court à signer à votre propre adresse et signez-le.", lien: "/signatures" },
        aRetenir: ["Le document est scellé à l'envoi : s'il change, la signature est bloquée.", "C'est une signature simple, non qualifiée."] },
      { id: "mi-3", titre: "Temps, encours et rentabilité", minutes: 8,
        objectif: "Savoir ce que rapporte chaque mission.",
        etapes: ["Saisissez les temps par mission.", "Encours et budgets montrent le travail fait et pas encore facturé.", "La rentabilité compare temps passés et honoraires.", "Les dérives remontent dans le rapport mensuel des associés."],
        exercice: { consigne: "Saisissez une heure sur une mission de test et regardez l'encours.", lien: "/timesheets" },
        aRetenir: ["Un encours ancien est une facture oubliée."] },
    ],
    quiz: [
      { question: "Que crée une proposition acceptée en ligne ?", options: ["Seulement une facture", "La mission, la lettre de mission et la facturation récurrente", "Un e-mail", "Rien, il faut tout ressaisir"], bonne: 1, explication: "L'acceptation enchaîne mission, lettre de mission et abonnement." },
      { question: "Comment le signataire prouve-t-il qu'il est le destinataire ?", options: ["Par un code envoyé à son e-mail", "Par son numéro de téléphone", "Il n'a rien à prouver", "Par une photo de sa pièce d'identité"], bonne: 0, explication: "Un code à six chiffres, valable 10 minutes, est envoyé à son adresse." },
      { question: "Le document a été modifié après l'envoi pour signature. Que se passe-t-il ?", options: ["Il est signé quand même", "La signature est bloquée", "La modification est annulée", "Le cabinet est prévenu mais signe"], bonne: 1, explication: "L'empreinte ne correspond plus : il faut une nouvelle demande." },
      { question: "La signature électronique de Cabinet 360 est-elle qualifiée ?", options: ["Oui", "Non, c'est une signature simple avec vérification de l'e-mail", "Oui pour les liasses", "Seulement à Dakar"], bonne: 1, explication: "Signature simple ; l'écran le dit au signataire." },
      { question: "Que signale un encours ancien ?", options: ["Une mission rentable", "Du travail fait mais pas facturé", "Un client parti", "Une erreur de TVA"], bonne: 1, explication: "L'encours est le travail non facturé." },
    ],
  },
  {
    id: "production", numero: 4, titre: "Production comptable", couleur: "#14532D", pourQui: "Collaborateurs comptables",
    resume: "Transformer relevés, pièces et mobile money en écritures justes, laisser l'application apprendre vos imputations, et tenir les associations et ONG en SYCEBNL.",
    lecons: [
      { id: "pr-1", titre: "Relevés bancaires : du MT940 aux écritures", minutes: 12,
        objectif: "Importer un relevé bancaire sans saisie.",
        etapes: ["Relevés bancaires des dossiers : choisissez le dossier, la banque et le compte 52.", "Déposez le relevé : MT940 (.sta, .txt), Excel ou CSV.", "Vérifiez le contrôle : solde d'ouverture + mouvements = solde de clôture.", "Importez : les écritures arrivent en attente ; un relevé déposé deux fois n'ajoute rien."],
        exercice: { consigne: "Importez un export Excel de relevé sur le dossier de test et lisez les justifications.", lien: "/comptabilite/releves-bancaires" },
        aRetenir: ["Un écart au contrôle des soldes signale souvent une page manquante."] },
      { id: "pr-2", titre: "Mobile money : Wave et Orange Money", minutes: 10,
        objectif: "Tenir la trésorerie d'une TPE dont la banque est le téléphone.",
        etapes: ["Import relevé Wave / OM : déposez l'export de l'opérateur.", "Chaque mouvement devient une écriture proposée, frais séparés.", "Les paiements sans pièce s'ajoutent à la liste des pièces à réclamer.", "Le client répond depuis son espace ou WhatsApp."],
        exercice: { consigne: "Ouvrez Pièces à réclamer et repérez ce que l'import a demandé.", lien: "/comptabilite/pieces-a-reclamer" },
        aRetenir: ["Un dépôt d'espèces n'est pas une vente : il passe en virement de fonds."] },
      { id: "pr-3", titre: "Revue des imputations et mémoire du cabinet", minutes: 10,
        objectif: "Valider vite, corriger une fois, ne plus corriger ensuite.",
        etapes: ["Revue des imputations : les écritures en attente, avec leur indice et leur justification.", "Validez, ou corrigez le compte puis validez.", "Chaque validation enseigne au dossier : le même libellé sera imputé pareil au prochain import.", "Les règles permanentes du cabinet complètent cette mémoire pour les agents IA."],
        exercice: { consigne: "Corrigez puis validez une écriture importée, réimportez un mouvement de même libellé et constatez.", lien: "/comptabilite/revue-imputations" },
        aRetenir: ["L'indice est la force de la règle, jamais une preuve."] },
      { id: "pr-4", titre: "Associations et ONG : le SYCEBNL", minutes: 15,
        objectif: "Tenir une association, une ONG ou un projet selon le système comptable OHADA des entités à but non lucratif.",
        etapes: ["Associations et ONG (SYCEBNL) : choisissez le client et passez-le en SYCEBNL.", "Créez ses projets et conventions : bailleur, devise, taux, budget par rubrique.", "Rattachez les dépenses aux rubriques : comptes et montants ne changent pas.", "Inscrivez chaque don au registre des donateurs, imprimez le reçu.", "Onglet États financiers : bilan, compte de résultat et système applicable ; onglet Fiscalité : agrément, TVA, dons déductibles."],
        exercice: { consigne: "Sur l'association du dossier de test, créez un projet, rattachez deux dépenses et inscrivez un don.", lien: "/ebnl" },
        aRetenir: ["Le registre des donateurs est numéroté sans interruption : une erreur se corrige par une nouvelle ligne.", "Au-delà de 30 millions FCFA de subventions, dons et legs par an, le système normal est obligatoire."] },
      { id: "pr-5", titre: "Secteur public et entreprises publiques", minutes: 20,
        objectif: "Suivre une entité du secteur parapublic : gouvernance, contrôles, budget public et matières.",
        etapes: ["Secteur public : choisissez le client, sa catégorie (établissement public, agence, société nationale, société à participation publique majoritaire) et sa tutelle.", "Onglet Gouvernance : remplissez la fiche selon la loi 2022-08 et enregistrez les réunions des organes.", "Onglet Contrôles : inscrivez les recommandations du CAC, du Contrôleur financier, de la Cour des comptes… et suivez-les.", "Établissement ou agence : saisissez le budget, puis chaque dépense de l'engagement au paiement ; le visa revient au comptable.", "Comptabilité des matières : entrées, sorties, puis procès-verbal d'inventaire."],
        exercice: { consigne: "Créez un établissement public de test, une ligne de dépense de 1 000 000 F, puis engagez, liquidez, mandatez et faites viser une dépense.", lien: "/secteur-public" },
        aRetenir: ["Une dépense ne peut être engagée au-delà des crédits disponibles de sa ligne.", "Le comptable vise avant de payer : sans visa, pas de paiement."] },
      { id: "pr-6", titre: "GIE, coopératives, entreprenants : la forme juridique", minutes: 15,
        objectif: "Faire piloter un dossier par sa forme juridique et tenir les registres propres aux GIE, coopératives et entreprenants.",
        etapes: ["Formes juridiques : choisissez le client et sa forme ; l'imposition et les obligations s'affichent.", "GIE ou société de personnes : inscrivez les membres et leurs quotes-parts (total 100 %), notez l'option pour l'IS si elle a été notifiée.", "Répartition du résultat : vérifiez le résultat tiré des écritures, calculez, puis faites valider par un expert.", "Coopérative : inscrivez les coopérateurs et leurs parts, saisissez les taux des statuts et les opérations de chacun pour les ristournes.", "Entreprenant : tenez le registre des recettes et des achats ; la CGU et l'alerte de seuil se calculent seules."],
        exercice: { consigne: "Créez un GIE de trois membres (40, 35 et 25 %) et répartissez un résultat de 3 000 000 F.", lien: "/formes-juridiques" },
        aRetenir: ["Un GIE n'ayant pas opté pour l'IS : chaque membre est imposé sur sa part (CGI, art. 4).", "La CGU est réservée aux personnes physiques, sous 50 millions F de chiffre d'affaires TTC."] },
    ],
    quiz: [
      { question: "Quel contrôle s'affiche à l'import d'un MT940 ?", options: ["Le contrôle de la TVA", "Solde d'ouverture + mouvements = solde de clôture", "Le contrôle du NINEA", "Aucun"], bonne: 1, explication: "Le relevé est vérifié par ses soldes." },
      { question: "Que se passe-t-il si le même relevé est importé deux fois ?", options: ["Les écritures sont doublées", "Rien n'est ajouté la seconde fois", "L'import est bloqué pour le mois", "Le relevé est supprimé"], bonne: 1, explication: "Chaque ligne a une empreinte ; les doublons sont ignorés." },
      { question: "Un dépôt d'espèces sur Wave est imputé en…", options: ["Vente", "Virement de fonds", "Charge", "Capital"], bonne: 1, explication: "Ce n'est pas une vente : virement de fonds (585)." },
      { question: "Que fait l'application quand vous corrigez et validez une imputation ?", options: ["Rien de plus", "Elle retient le libellé pour l'imputer pareil la prochaine fois sur ce dossier", "Elle prévient le client", "Elle bloque le dossier"], bonne: 1, explication: "C'est la mémoire d'imputation du dossier." },
      { question: "Quel référentiel s'applique à une ONG ou une association dans l'espace OHADA ?", options: ["Le SYSCOHADA révisé", "Le SYCEBNL", "Aucun", "Le plan comptable du pays du bailleur"], bonne: 1, explication: "Depuis le 1er janvier 2024, les entités à but non lucratif relèvent du SYCEBNL." },
      { question: "Dans un établissement public, qui vise le mandat avant paiement ?", options: ["L'ordonnateur", "L'agent comptable", "Le commissaire aux comptes", "Le fournisseur"], bonne: 1, explication: "Séparation ordonnateur / comptable : le comptable vise, puis paie." },
      { question: "Un GIE sans option pour l'impôt sur les sociétés : qui est imposé sur le résultat ?", options: ["Le GIE", "Chaque membre, sur sa part", "Personne", "Le président du GIE"], bonne: 1, explication: "Transparence : chaque membre est imposé sur sa part, sauf option du groupement (CGI, art. 4)." },
      { question: "L'indice affiché à côté d'une écriture est…", options: ["Une preuve", "La force de la règle appliquée", "Le montant de TVA", "La note du client"], bonne: 1, explication: "Un indice, jamais une preuve : la pièce fait foi." },
    ],
  },
  {
    id: "cloture", numero: 5, titre: "Clôture et états financiers", couleur: "#334155", pourQui: "Chefs de mission, experts",
    resume: "Clôturer le mois avec l'agent, contrôler la balance et les annexes, produire les états SYSCOHADA.",
    lecons: [
      { id: "cl5-1", titre: "La clôture mensuelle avec l'agent", minutes: 10,
        objectif: "Savoir ce qui manque avant de fermer un mois.",
        etapes: ["Le 5 du mois, l'agent de clôture passe sur tous les dossiers.", "Il signale charges récurrentes manquantes, écarts, dotations, pièces et déclarations en attente.", "Il propose des écritures : vous les appliquez, elles arrivent en attente.", "Verrouillez la période une fois propre."],
        exercice: { consigne: "Lancez l'agent de clôture sur le dossier de test pour le mois dernier.", lien: "/comptabilite/agent-cloture" },
        aRetenir: ["Une période verrouillée n'accepte plus aucune écriture, ni import."] },
      { id: "cl5-2", titre: "Contrôle des états et des annexes", minutes: 12,
        objectif: "Ne rien signer avec une balance fausse ou une annexe incomplète.",
        etapes: ["Choisissez le dossier et la date d'arrêté.", "Traitez les points bloquants : équilibre, caisse créditrice, comptes d'attente, amortissements.", "Justifiez les autres : banque créditrice, clients créditeurs, TVA, charges sociales.", "Cochez chaque information d'annexe une fois rédigée ; l'avancement est enregistré."],
        exercice: { consigne: "Lancez le contrôle sur le dossier de test et listez les points bloquants.", lien: "/audit/controle-etats" },
        aRetenir: ["Un compte d'attente ne peut pas figurer au bilan."] },
      { id: "cl5-3", titre: "États financiers et liasse", minutes: 8,
        objectif: "Produire bilan, compte de résultat, TFT et liasse SYSCOHADA.",
        etapes: ["États financiers SYSCOHADA : bilan, résultat, flux de trésorerie.", "Liasse fiscale automatique : remplie depuis la balance, avec contrôles.", "Rapport santé PDF pour le dirigeant.", "Faites signer les états par signature électronique."],
        exercice: { consigne: "Ouvrez les états financiers du dossier de test et repérez le TFT.", lien: "/etats-financiers" },
        aRetenir: ["La liasse se remplit depuis la balance : corrigez la balance, pas la liasse."] },
    ],
    quiz: [
      { question: "Quand l'agent de clôture passe-t-il automatiquement ?", options: ["Chaque lundi", "Le 5 de chaque mois", "À la demande seulement", "Le 31 décembre"], bonne: 1, explication: "Le 5 du mois, sur tous les dossiers, pour le mois écoulé." },
      { question: "Peut-on importer un relevé dans une période verrouillée ?", options: ["Oui", "Non, l'import entier est refusé", "Oui, en attente", "Seulement l'administrateur"], bonne: 1, explication: "Rien n'entre dans une période verrouillée." },
      { question: "Un solde au compte 471 à la clôture est…", options: ["Normal", "Un point bloquant", "Une information d'annexe", "Une écriture de TVA"], bonne: 1, explication: "Les comptes d'attente doivent être soldés." },
      { question: "Une banque créditrice doit être…", options: ["Laissée telle quelle", "Reclassée en concours bancaires courants (565)", "Mise en capital", "Supprimée"], bonne: 1, explication: "Un découvert se reclasse en 565." },
      { question: "La liasse présente une erreur. Où corriger ?", options: ["Dans la liasse", "Dans la balance (les écritures)", "Dans le PDF", "Nulle part"], bonne: 1, explication: "La liasse se remplit depuis la balance." },
    ],
  },
  {
    id: "fiscal-paie", numero: 6, titre: "Fiscalité, paie et social", couleur: "#5B21B6", pourQui: "Collaborateurs fiscaux et paie",
    resume: "Voir le risque fiscal avant l'administration, répondre avec les textes, faire la paie et ouvrir l'espace salarié.",
    lecons: [
      { id: "fp-1", titre: "Sentinelle fiscale et facture électronique", minutes: 10,
        objectif: "Repérer les dossiers à risque et émettre des factures conformes.",
        etapes: ["La sentinelle passe le portefeuille au crible : déclarations, écarts, retards.", "Chaque facture d'honoraires se vérifie au format structuré (UBL) avant transmission.", "Les factures électroniques reçues se lisent dans leur écran.", "La transmission à la DGID s'active dès que la plateforme officielle est ouverte."],
        exercice: { consigne: "Ouvrez la sentinelle et le dossier le plus à risque.", lien: "/fiscalite/sentinelle" },
        aRetenir: ["Une facture scellée ne se modifie plus : on émet un avoir."] },
      { id: "fp-2", titre: "L'assistant fiscal sourcé", minutes: 10,
        objectif: "Obtenir des réponses citées, tirées de vos textes.",
        etapes: ["Ajoutez vos textes à la base : CGI, LPF, Actes uniformes, conventions, circulaires (PDF texte ou collé).", "Posez la question en français courant.", "Chaque [n] de la réponse renvoie au passage cité, à droite.", "Sans passage pertinent, l'assistant le dit : ajoutez le texte manquant."],
        exercice: { consigne: "Ajoutez un extrait de texte fiscal et posez une question dont il contient la réponse.", lien: "/fiscalite/assistant-source" },
        aRetenir: ["La base doit être tenue à jour après chaque loi de finances."] },
      { id: "fp-3", titre: "Paie et espace salarié", minutes: 12,
        objectif: "Valider la paie et donner aux salariés l'accès à leurs bulletins.",
        etapes: ["Paie & Social : saisissez les variables, validez la période.", "Espace salarié : choisissez l'employeur, ouvrez l'accès de chaque salarié.", "Envoyez le lien par e-mail ou copiez-le pour WhatsApp.", "Les demandes (congé, attestation, correction, avance) arrivent sur la même page : acceptez ou refusez avec une réponse."],
        exercice: { consigne: "Ouvrez l'accès d'un salarié de test et faites une demande de congé depuis son espace.", lien: "/payroll/espace-salaries" },
        aRetenir: ["Le salarié ne voit que les bulletins d'une paie validée ou payée.", "Un lien se ferme ou se renouvelle en un clic."] },
    ],
    quiz: [
      { question: "L'assistant fiscal sourcé ne trouve aucun passage. Que fait-il ?", options: ["Il répond de mémoire", "Il le dit et invite à ajouter le texte", "Il invente une référence", "Il cherche sur Internet"], bonne: 1, explication: "Il ne répond qu'à partir de la base du cabinet." },
      { question: "Que signifie [2] dans une réponse de l'assistant ?", options: ["Deux sources", "Le passage numéro 2 qui fonde l'affirmation", "Une note de bas de page vide", "Le niveau de confiance"], bonne: 1, explication: "Chaque citation renvoie au passage affiché à droite." },
      { question: "Quels bulletins voit le salarié dans son espace ?", options: ["Tous, même en brouillon", "Ceux d'une paie validée ou payée", "Aucun", "Ceux de ses collègues"], bonne: 1, explication: "Les brouillons restent invisibles." },
      { question: "Un lien d'espace salarié a été transmis par erreur. Que faire ?", options: ["Rien", "Le renouveler ou fermer l'accès", "Supprimer le salarié", "Changer le mot de passe du cabinet"], bonne: 1, explication: "Renouveler rend l'ancien lien inutilisable." },
      { question: "Une facture électronique scellée contient une erreur. On…", options: ["La modifie", "Émet un avoir", "La supprime", "La rescelle"], bonne: 1, explication: "Une facture scellée ne se modifie plus." },
    ],
  },
  {
    id: "audit", numero: 7, titre: "Audit et commissariat aux comptes", couleur: "#7F1D1D", pourQui: "Commissaires aux comptes, auditeurs",
    resume: "Noter toutes les écritures, circulariser en ligne, relier chaque chiffre à sa pièce.",
    lecons: [
      { id: "au-1", titre: "Score de risque de toutes les écritures", minutes: 10,
        objectif: "Concentrer les tests là où est le risque.",
        etapes: ["Score de risque des écritures : choisissez le dossier ou déposez un FEC.", "Chaque écriture reçoit une note : montant rond, week-end, compte sensible, libellé vague…", "La carte de chaleur montre les cycles à risque.", "L'agent risques d'audit propose les procédures par assertion."],
        exercice: { consigne: "Lancez le score sur le dossier de test et ouvrez les dix écritures les plus risquées.", lien: "/audit/score-risque" },
        aRetenir: ["100 % des écritures sont notées, pas un échantillon."] },
      { id: "au-2", titre: "Confirmations externes en ligne", minutes: 12,
        objectif: "Circulariser banques, clients, fournisseurs et avocats sans courrier.",
        etapes: ["Confirmations externes : choisissez l'entité et la date d'arrêté.", "Listez les tiers ; laissez le solde attendu vide, il se calcule depuis les écritures du compte.", "Envoyez : chaque tiers répond sur un lien personnel, relevé joint.", "Suivez le taux de réponse et les écarts ; les relances partent tous les 7 jours, 3 fois au plus."],
        exercice: { consigne: "Envoyez une demande de confirmation à votre propre adresse et répondez avec un écart.", lien: "/audit/circularisation" },
        aRetenir: ["La réponse arrive au cabinet sans passer par l'entité, scellée."] },
      { id: "au-3", titre: "Chaque chiffre relié à sa pièce", minutes: 10,
        objectif: "Documenter les tests de détail dans le dossier de travail.",
        etapes: ["Pièces liées aux écritures : choisissez le compte et l'exercice.", "Pour chaque écriture importante, choisissez le justificatif.", "Le montant lu sur la pièce est rapproché du montant comptabilisé.", "La couverture et les écarts s'affichent ; depuis la revue analytique, « Relier aux pièces » ouvre le compte."],
        exercice: { consigne: "Reliez trois écritures du compte 6 à leurs pièces.", lien: "/audit/snip-to-source" },
        aRetenir: ["Un montant de pièce manquant se saisit : le statut passe de « à vérifier » à concordant ou écart."] },
    ],
    quiz: [
      { question: "Combien d'écritures le score de risque examine-t-il ?", options: ["Un échantillon de 25", "Toutes", "Celles du dernier mois", "Celles au-dessus du seuil"], bonne: 1, explication: "Toutes les écritures sont notées." },
      { question: "Le solde attendu d'une confirmation est laissé vide. Que fait l'application ?", options: ["Elle refuse", "Elle le calcule depuis les écritures du compte à la date d'arrêté", "Elle met zéro", "Elle demande au client"], bonne: 1, explication: "Le solde est calculé à la date d'arrêté." },
      { question: "Combien de relances automatiques au plus pour une confirmation ?", options: ["1", "3", "10", "Aucune"], bonne: 1, explication: "Tous les 7 jours, trois fois au plus." },
      { question: "Par où passe la réponse d'une banque circularisée ?", options: ["Par l'entité auditée", "Directement au cabinet", "Par le client du cabinet", "Par la DGID"], bonne: 1, explication: "La réponse arrive directement au cabinet, scellée." },
      { question: "Une pièce reliée n'a pas de montant lu. Son statut est…", options: ["Concordant", "Écart", "À vérifier", "Refusé"], bonne: 2, explication: "Sans montant, le lien reste « à vérifier »." },
    ],
  },
  {
    id: "conseil", numero: 8, titre: "Conseil et prévisions", couleur: "#0F5257", pourQui: "Associés, conseillers",
    resume: "Bâtir des prévisions à trois états, comparer des scénarios et situer le client parmi ses pairs.",
    lecons: [
      { id: "co-1", titre: "Prévisions à trois états", minutes: 15,
        objectif: "Montrer au dirigeant résultat, trésorerie et bilan des 12 à 36 prochains mois.",
        etapes: ["Choisissez le dossier : la base se remplit depuis les écritures, chaque montant reste modifiable.", "Réglez les hypothèses : croissance, achats, délais clients et fournisseurs, impôt.", "Ajoutez les événements : embauches, investissements, emprunts, apports, dividendes.", "Lisez la courbe de trésorerie et la date d'un éventuel découvert ; enregistrez le scénario."],
        exercice: { consigne: "Créez deux scénarios (avec et sans embauche) et comparez leur trésorerie la plus basse.", lien: "/conseil/previsions" },
        aRetenir: ["Le bilan s'équilibre chaque mois par construction.", "La trésorerie découle des hypothèses, ce n'est jamais une hypothèse."] },
      { id: "co-2", titre: "Benchmark sectoriel du portefeuille", minutes: 8,
        objectif: "Situer un dossier par rapport aux autres dossiers du même secteur.",
        etapes: ["Benchmark sectoriel : choisissez le dossier.", "Lisez sa position (quartile, médiane) sur la marge, les charges, les délais.", "Un écart net ouvre une conversation de conseil.", "Les chiffres restent anonymes."],
        exercice: { consigne: "Ouvrez le benchmark du dossier de test et notez un écart à la médiane.", lien: "/cabinet/benchmark-sectoriel" },
        aRetenir: ["Le benchmark n'utilise que les dossiers du cabinet."] },
    ],
    quiz: [
      { question: "Dans les prévisions, la trésorerie est…", options: ["Une hypothèse saisie", "Le résultat du résultat, du BFR et des flux d'investissement et de financement", "Fixe", "Celle du mois dernier"], bonne: 1, explication: "Elle découle des autres états." },
      { question: "Que vérifie l'écran chaque mois ?", options: ["La TVA", "L'équilibre du bilan", "Le NINEA", "Les salaires"], bonne: 1, explication: "Actif = passif chaque mois." },
      { question: "Où est payé l'impôt sur les sociétés dans le modèle ?", options: ["Chaque mois", "Au 4e mois de l'année suivante", "Jamais", "En décembre"], bonne: 1, explication: "Il est provisionné puis payé au 4e mois de l'année suivante." },
      { question: "Le benchmark compare un dossier à…", options: ["Tous les cabinets du pays", "Les dossiers du même secteur dans le cabinet", "Les entreprises cotées", "Rien"], bonne: 1, explication: "Seulement les dossiers du cabinet, anonymes." },
      { question: "Combien de mois peut couvrir une prévision ?", options: ["6", "12, 24 ou 36", "60", "120"], bonne: 1, explication: "Horizon de 12, 24 ou 36 mois." },
    ],
  },
  {
    id: "agents", numero: 9, titre: "Agents IA et règles du cabinet", couleur: "#18181B", pourQui: "Tout le cabinet",
    resume: "Faire travailler l'équipe d'agents, écrire ses propres agents et leur apprendre les règles de la maison.",
    lecons: [
      { id: "ag-1", titre: "L'équipe d'agents et le collègue IA", minutes: 10,
        objectif: "Savoir ce que fait chaque agent et quand le lancer.",
        etapes: ["Agents : clôture, pointage des pièces, risques d'audit, santé du portefeuille.", "Le collègue IA répond sur un dossier ou tout le cabinet, à partir de vos données.", "Raccourcis : préparer un rendez-vous, priorités de la semaine, message au client.", "Rien n'est modifié sans vous : les agents proposent."],
        exercice: { consigne: "Demandez au collègue IA de préparer un rendez-vous avec le dossier de test.", lien: "/collegue-ia" },
        aRetenir: ["Chaque passage consomme des crédits IA, visibles dans « IA : niveau et crédits »."] },
      { id: "ag-2", titre: "Agents personnalisés et bibliothèque", minutes: 10,
        objectif: "Créer un agent comme on brief un collaborateur.",
        etapes: ["Agents personnalisés : partez d'un des 16 agents de la bibliothèque.", "Adaptez les consignes à votre méthode.", "Choisissez la portée (un dossier, le portefeuille, le cabinet) et le déclenchement (manuel ou mensuel).", "Lancez-le et lisez son travail."],
        exercice: { consigne: "Ajoutez « Comptes d'attente à apurer » et lancez-le sur le dossier de test.", lien: "/agents/personnalises" },
        aRetenir: ["Un agent mensuel passe le 5 du mois, sauf ceux à portée « un dossier »."] },
      { id: "ag-3", titre: "Les règles permanentes du cabinet", minutes: 8,
        objectif: "Faire appliquer vos usages par tous les agents.",
        etapes: ["IA : niveau et crédits › Règles permanentes du cabinet.", "Écrivez une règle par ligne : seuils, comptes, ton, délais.", "Sous le collègue IA, « Retenir une règle du cabinet » en ajoute une en un clic.", "Elles s'appliquent à la réponse suivante de chaque agent."],
        exercice: { consigne: "Ajoutez la règle « Toujours vouvoyer le client » et demandez un message au collègue IA.", lien: "/settings/ai" },
        aRetenir: ["Les règles complètent les consignes des agents, sans jamais passer avant la loi."] },
    ],
    quiz: [
      { question: "Un agent IA peut-il modifier la comptabilité sans vous ?", options: ["Oui", "Non, il propose et vous validez", "Seulement la nuit", "Oui pour les petits montants"], bonne: 1, explication: "Les agents proposent ; un collaborateur valide." },
      { question: "Combien d'agents prêts à l'emploi contient la bibliothèque ?", options: ["4", "16", "50", "100"], bonne: 1, explication: "Seize agents, à adapter." },
      { question: "Où écrire les règles permanentes du cabinet ?", options: ["Dans chaque agent", "Dans « IA : niveau et crédits »", "Dans la messagerie", "Nulle part"], bonne: 1, explication: "Une seule fois, pour tous les agents." },
      { question: "Que consomme chaque passage d'agent ?", options: ["Rien", "Des crédits IA", "Des heures facturables", "Des points de fidélité"], bonne: 1, explication: "La consommation est visible par fonction." },
      { question: "Un agent mensuel à portée « un dossier » passe-t-il automatiquement le 5 ?", options: ["Oui", "Non, il faut choisir le dossier à chaque lancement", "Oui, sur le premier dossier", "Seulement en décembre"], bonne: 1, explication: "La portée « dossier » demande un choix." },
    ],
  },
  {
    id: "securite", numero: 10, titre: "Sécurité et bonnes pratiques", couleur: "#3B2F63", pourQui: "Tout le cabinet",
    resume: "Protéger le secret professionnel au quotidien : accès, liens, pièces, IA et incidents.",
    lecons: [
      { id: "se-1", titre: "Comptes, mots de passe et accès", minutes: 8,
        objectif: "Ne jamais être la porte d'entrée.",
        etapes: ["Un compte par personne, jamais partagé.", "Un mot de passe long et unique, gardé dans un gestionnaire de mots de passe.", "Fermez la session sur un poste partagé.", "Signalez tout départ : l'administrateur retire l'accès le jour même."],
        exercice: { consigne: "Vérifiez votre rôle dans l'application et demandez à l'administrateur la liste des comptes actifs.", lien: "/settings" },
        aRetenir: ["Un compte partagé rend la traçabilité impossible."] },
      { id: "se-2", titre: "Liens personnels, pièces et données clients", minutes: 8,
        objectif: "Partager sans exposer.",
        etapes: ["Les liens de portail, de signature, de confirmation et d'espace salarié sont personnels : envoyez-les à la bonne personne seulement.", "Un lien transmis par erreur se renouvelle ou se ferme.", "Ne téléchargez pas les pièces sur un poste personnel ou une clé non chiffrée.", "N'envoyez jamais une clé, un mot de passe ou un code par WhatsApp ou e-mail."],
        exercice: { consigne: "Renouvelez le lien d'espace d'un salarié de test et constatez que l'ancien ne fonctionne plus.", lien: "/payroll/espace-salaries" },
        aRetenir: ["Le cabinet ne demande jamais le code de signature d'un client."] },
      { id: "se-3", titre: "L'IA et les incidents", minutes: 8,
        objectif: "Utiliser l'IA sans fuite, et réagir vite en cas d'incident.",
        etapes: ["Le moteur principal n'entraîne pas ses modèles sur vos données ; le moteur de secours reçoit des noms masqués et peut être désactivé par le cabinet.", "Ne collez pas de données d'un client dans un outil d'IA extérieur.", "Un doute (e-mail suspect, accès inhabituel, pièce étrange) : prévenez immédiatement l'administrateur.", "Ne tentez pas de corriger seul : la trace compte pour l'enquête."],
        exercice: { consigne: "Ouvrez « IA : niveau et crédits » et repérez le réglage du moteur de secours.", lien: "/settings/ai" },
        aRetenir: ["Signaler vite coûte moins cher que cacher."] },
    ],
    quiz: [
      { question: "Un collègue vous demande votre mot de passe pour avancer un dossier. Vous…", options: ["Le lui donnez", "Refusez : chacun son compte", "L'écrivez sur un post-it", "L'envoyez par WhatsApp"], bonne: 1, explication: "Un compte par personne : sinon plus de traçabilité." },
      { question: "Un lien d'espace client a été envoyé à la mauvaise personne. Vous…", options: ["Attendez", "Renouvelez ou désactivez le lien", "Supprimez le client", "Changez de logiciel"], bonne: 1, explication: "Le renouvellement rend l'ancien lien inutilisable." },
      { question: "Le cabinet peut-il demander au client son code de signature ?", options: ["Oui", "Jamais", "Seulement par téléphone", "Seulement à Dakar"], bonne: 1, explication: "Le code est personnel au signataire." },
      { question: "Vous recevez un e-mail suspect avec une pièce jointe. Premier réflexe ?", options: ["L'ouvrir pour voir", "Prévenir l'administrateur sans l'ouvrir", "Le transférer à tout le cabinet", "Répondre à l'expéditeur"], bonne: 1, explication: "Signaler sans ouvrir, et laisser la trace intacte." },
      { question: "Coller les comptes d'un client dans un outil d'IA grand public est…", options: ["Sans risque", "À éviter : les données sortent du cadre du cabinet", "Obligatoire", "Recommandé"], bonne: 1, explication: "Seuls les outils intégrés au cabinet respectent son cadre." },
    ],
  },
];

export const NOMBRE_LECONS = PARCOURS.reduce((s, p) => s + p.lecons.length, 0);
export const DUREE_TOTALE_MINUTES = PARCOURS.reduce((s, p) => s + p.lecons.reduce((t, l) => t + l.minutes, 0), 0);

export function parcoursParId(id: string) { return PARCOURS.find((p) => p.id === id) ?? null; }
export function leconParId(id: string) {
  for (const p of PARCOURS) { const l = p.lecons.find((x) => x.id === id); if (l) return { parcours: p, lecon: l }; }
  return null;
}

/** Note d'un quiz (0 à 100) et réussite. */
export function corriger(p: Parcours, reponses: number[]): { score: number; reussi: boolean; corrections: { juste: boolean; bonne: number; explication: string }[] } {
  const corrections = p.quiz.map((q, i) => ({ juste: reponses[i] === q.bonne, bonne: q.bonne, explication: q.explication }));
  const score = Math.round((corrections.filter((c) => c.juste).length / p.quiz.length) * 100);
  return { score, reussi: score >= SEUIL_REUSSITE, corrections };
}

/** Version du quiz sans les bonnes réponses, pour le navigateur. */
export function quizPublic(p: Parcours) {
  return p.quiz.map((q) => ({ question: q.question, options: q.options }));
}
