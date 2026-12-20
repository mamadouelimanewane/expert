export const publicCatalogue = [
  {
    title: "Pilotage du cabinet",
    workspace: "/bi",
    description: "Organisez le travail quotidien, les échéances et la supervision du cabinet.",
    tools: ["Boîte de réception", "Hub des modules", "Cockpit EMOA", "Agenda partagé", "Supervision", "Qualité du cabinet", "Rapport mensuel", "Ma journée"],
  },
  {
    title: "Clients et relation",
    workspace: "/clients",
    description: "Centralisez les dossiers, les échanges et les demandes de pièces.",
    tools: ["CRM 360°", "Messagerie et visioconférence", "Demandes aux clients", "Portail client", "Onboarding des clients", "Boîte mail de l’équipe"],
  },
  {
    title: "Missions et honoraires",
    workspace: "/missions",
    description: "Suivez les missions depuis la proposition jusqu’à la facturation.",
    tools: ["Missions et tâches", "Temps et rentabilité", "Opportunités de missions", "Appels d’offres", "Propositions en ligne", "Lettres de mission", "Facturation et honoraires", "Encours et budgets", "Signature électronique"],
  },
  {
    title: "Agents IA",
    workspace: "/agents/orchestrateur",
    description: "Découvrez les assistants métier et les usages de l’IA en production.",
    tools: ["Équipe d’agents IA", "Collègue IA", "Agent de clôture mensuelle", "Agent de pointage", "Agent risques d’audit", "Agents personnalisés", "Assistant IA Expert", "Nexus-Go vocal", "Niveau et crédits IA", "Règles du cabinet"],
  },
  {
    title: "Production comptable",
    workspace: "/comptabilite/production",
    description: "Préparez et révisez les comptes selon le contexte juridique des dossiers.",
    tools: ["Cockpit client", "Production et révision", "Revue des imputations", "Revue analytique assistée", "Banque et lettrage", "Gestion documentaire", "Rapport santé", "Relevés bancaires", "Associations et ONG", "Secteur public", "GIE et coopératives"],
  },
  {
    title: "Clôture et états financiers",
    workspace: "/comptabilite/cloture-mensuelle",
    description: "Retrouvez les travaux de clôture et les états de synthèse.",
    tools: ["Clôture mensuelle", "Clôture annuelle", "Liasse fiscale", "États financiers SYSCOHADA"],
  },
  {
    title: "Fiscalité, paie et social",
    workspace: "/fiscalite",
    description: "Suivez les échéances et les travaux fiscaux et sociaux.",
    tools: ["Fiscalité et simulateur", "Sentinelle fiscale", "Factures électroniques", "Radar fiscal", "Paie et social", "Bibliothèque OHADA", "Assistant fiscal", "Espace salarié"],
  },
  {
    title: "Audit et commissariat aux comptes",
    workspace: "/audit",
    description: "Structurez les contrôles, la revue des risques et la conformité.",
    tools: ["Audit FEC", "Commissariat aux comptes", "Audit légal", "Score de risque des écritures", "Inventaires physiques", "KYC et LCB-FT", "Gouvernance et AG", "Confirmations externes", "Pièces liées aux écritures", "Contrôle des états et annexes"],
  },
  {
    title: "Grandes entreprises et groupes",
    workspace: "/corporate/consolidation",
    description: "Explorez les travaux de consolidation et d’analyse des groupes.",
    tools: ["Consolidation SYSCOHADA", "Audit de groupe", "Comptabilité analytique", "Multi-devises"],
  },
  {
    title: "Conseil et stratégie",
    workspace: "/strategy/business-plan",
    description: "Accompagnez les décisions et les missions de conseil.",
    tools: ["Benchmark sectoriel", "Business plan", "Valorisation et M&A", "Simulateur zone franche", "Prévisions financières"],
  },
  {
    title: "TPE, mobile money et fintech",
    workspace: "/comptabilite/tpe-dashboard",
    description: "Retrouvez les usages adaptés aux petites entreprises et aux paiements régionaux.",
    tools: ["Abonnés TPE", "Statut entreprenant", "Traitement assisté", "Hub WhatsApp", "Mobile Money", "Import Wave et Orange Money", "Pièces à réclamer", "Paiements", "Dossier crédit", "Score de solvabilité", "Simulateur douanier"],
  },
  {
    title: "Plateforme, sécurité et migration",
    workspace: "/plan",
    description: "Préparez la reprise des dossiers et découvrez les ressources de la plateforme.",
    tools: ["Migration comptable", "API et intégrations", "Sécurité et confidentialité", "Tarifs", "Programme partenaire", "Plan de l’application", "Académie Cabinet 360"],
  },
] as const;
