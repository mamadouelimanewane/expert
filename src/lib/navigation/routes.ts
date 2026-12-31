// ─────────────────────────────────────────────────────────────────────────────
// Inventaire des écrans de l'application.
//
// FICHIER GÉNÉRÉ — ne pas modifier à la main.
// Régénérer avec : npm run routes:generate
//
// La barre latérale ne peut pas exposer les 494 écrans sans devenir
// illisible : elle en présente une sélection. Cet inventaire alimente la page
// « Plan de l'application » (/plan), qui rend chacun d'eux atteignable.
//
// Le test tests/navigation.test.ts échoue si une page existe sans figurer ici,
// ce qui empêche l'inventaire de dériver au fil des ajouts.
// ─────────────────────────────────────────────────────────────────────────────

export type Ecran = {
    href: string;
    label: string;
};

export type SectionNavigation = {
    nom: string;
    pages: Ecran[];
};

export const SECTIONS_NAVIGATION: SectionNavigation[] = [
    {
        "nom": "Abonnement",
        "pages": [
            {
                "href": "/abonnement",
                "label": "Abonnement"
            }
        ]
    },
    {
        "nom": "Academie",
        "pages": [
            {
                "href": "/academie",
                "label": "Academie"
            },
            {
                "href": "/academie/certificat",
                "label": "Certificat"
            },
            {
                "href": "/academie/equipe",
                "label": "Equipe"
            }
        ]
    },
    {
        "nom": "Academy",
        "pages": [
            {
                "href": "/academy",
                "label": "Academy"
            },
            {
                "href": "/academy/lms",
                "label": "Lms"
            }
        ]
    },
    {
        "nom": "Accompagnement",
        "pages": [
            {
                "href": "/accompagnement",
                "label": "Accompagnement"
            },
            {
                "href": "/accompagnement/comparateur-financement",
                "label": "Comparateur Financement"
            },
            {
                "href": "/accompagnement/efacture",
                "label": "Efacture"
            },
            {
                "href": "/accompagnement/entreprenant",
                "label": "Entreprenant"
            },
            {
                "href": "/accompagnement/financement-bancaire",
                "label": "Financement Bancaire"
            },
            {
                "href": "/accompagnement/marches-publics",
                "label": "Marches Publics"
            },
            {
                "href": "/accompagnement/optimiseur-remboursement",
                "label": "Optimiseur Remboursement"
            },
            {
                "href": "/accompagnement/paie-multipayes",
                "label": "Paie Multipayes"
            },
            {
                "href": "/accompagnement/recouvrement",
                "label": "Recouvrement"
            }
        ]
    },
    {
        "nom": "Accord Traitement",
        "pages": [
            {
                "href": "/accord-traitement",
                "label": "Accord Traitement"
            }
        ]
    },
    {
        "nom": "Accueil",
        "pages": [
            {
                "href": "/",
                "label": "Accueil"
            }
        ]
    },
    {
        "nom": "Admin",
        "pages": [
            {
                "href": "/admin/demo",
                "label": "Demo"
            },
            {
                "href": "/admin/erreurs",
                "label": "Erreurs"
            },
            {
                "href": "/admin/prospects",
                "label": "Prospects"
            },
            {
                "href": "/admin/saas",
                "label": "Saas"
            }
        ]
    },
    {
        "nom": "Advisory",
        "pages": [
            {
                "href": "/advisory",
                "label": "Advisory"
            },
            {
                "href": "/advisory/due-diligence",
                "label": "Due Diligence"
            },
            {
                "href": "/advisory/esg",
                "label": "Esg"
            },
            {
                "href": "/advisory/evaluation",
                "label": "Evaluation"
            },
            {
                "href": "/advisory/scoring-esg-brvm",
                "label": "Scoring Esg Brvm"
            }
        ]
    },
    {
        "nom": "Agenda",
        "pages": [
            {
                "href": "/agenda",
                "label": "Agenda"
            }
        ]
    },
    {
        "nom": "Agents",
        "pages": [
            {
                "href": "/agents",
                "label": "Agents"
            },
            {
                "href": "/agents/analyste",
                "label": "Analyste"
            },
            {
                "href": "/agents/cfo-storytelling",
                "label": "Cfo Storytelling"
            },
            {
                "href": "/agents/connaissances",
                "label": "Connaissances"
            },
            {
                "href": "/agents/fiscal-defender",
                "label": "Fiscal Defender"
            },
            {
                "href": "/agents/missions",
                "label": "Missions"
            },
            {
                "href": "/agents/orchestrateur",
                "label": "Orchestrateur"
            },
            {
                "href": "/agents/parametrage",
                "label": "Parametrage"
            },
            {
                "href": "/agents/personnalises",
                "label": "Personnalises"
            },
            {
                "href": "/agents/planificateur",
                "label": "Planificateur"
            },
            {
                "href": "/agents/pointage",
                "label": "Pointage"
            },
            {
                "href": "/agents/procedures",
                "label": "Procedures"
            },
            {
                "href": "/agents/risques",
                "label": "Risques"
            },
            {
                "href": "/agents/sentinel-cloture",
                "label": "Sentinel Cloture"
            },
            {
                "href": "/agents/whatsapp-collector",
                "label": "Whatsapp Collector"
            }
        ]
    },
    {
        "nom": "Aide",
        "pages": [
            {
                "href": "/aide",
                "label": "Aide"
            },
            {
                "href": "/aide/support",
                "label": "Support"
            }
        ]
    },
    {
        "nom": "Analyse crédit",
        "pages": [
            {
                "href": "/credit-insights",
                "label": "Analyse crédit"
            }
        ]
    },
    {
        "nom": "Analyse financière",
        "pages": [
            {
                "href": "/analysis/cash-flow-predictive",
                "label": "Cash Flow Predictive"
            },
            {
                "href": "/analysis/cash-forecast",
                "label": "Cash Forecast"
            },
            {
                "href": "/analysis/cash-forecast-13s",
                "label": "Cash Forecast 13s"
            },
            {
                "href": "/analysis/clients/radar",
                "label": "Clients › Radar"
            },
            {
                "href": "/analysis/credit-insights",
                "label": "Credit Insights"
            },
            {
                "href": "/analysis/deep",
                "label": "Deep"
            },
            {
                "href": "/analysis/deep/war-room",
                "label": "Deep › War Room"
            },
            {
                "href": "/analysis/dupont-waterfall",
                "label": "Dupont Waterfall"
            },
            {
                "href": "/analysis/financial",
                "label": "Financial"
            },
            {
                "href": "/analysis/financial/health-radar",
                "label": "Financial › Health Radar"
            },
            {
                "href": "/analysis/financial/stress-simulator",
                "label": "Financial › Stress Simulator"
            },
            {
                "href": "/analysis/profitability",
                "label": "Profitability"
            },
            {
                "href": "/analysis/tax-simulator",
                "label": "Tax Simulator"
            },
            {
                "href": "/analysis/tiers",
                "label": "Tiers"
            }
        ]
    },
    {
        "nom": "Analytique",
        "pages": [
            {
                "href": "/analytique",
                "label": "Analytique"
            }
        ]
    },
    {
        "nom": "Annuaire",
        "pages": [
            {
                "href": "/annuaire",
                "label": "Annuaire"
            }
        ]
    },
    {
        "nom": "Appels Offres",
        "pages": [
            {
                "href": "/appels-offres",
                "label": "Appels Offres"
            },
            {
                "href": "/appels-offres/bibliotheque",
                "label": "Bibliotheque"
            }
        ]
    },
    {
        "nom": "Assistant",
        "pages": [
            {
                "href": "/assistant",
                "label": "Assistant"
            },
            {
                "href": "/assistant/cocounsel",
                "label": "Cocounsel"
            }
        ]
    },
    {
        "nom": "Audit",
        "pages": [
            {
                "href": "/audit/ai-assisted",
                "label": "ai Assisted"
            },
            {
                "href": "/audit/ai-reasoning",
                "label": "ai Reasoning"
            },
            {
                "href": "/audit",
                "label": "Audit"
            },
            {
                "href": "/audit/audit-interne",
                "label": "Audit Interne"
            },
            {
                "href": "/audit/autres-missions",
                "label": "Autres Missions"
            },
            {
                "href": "/audit/bailleurs",
                "label": "Bailleurs"
            },
            {
                "href": "/audit/cac-suite",
                "label": "Cac Suite"
            },
            {
                "href": "/audit/circularisation",
                "label": "Circularisation"
            },
            {
                "href": "/audit/controle-etats",
                "label": "Controle Etats"
            },
            {
                "href": "/audit/controle-interne",
                "label": "Controle Interne"
            },
            {
                "href": "/audit/conventions-reglementees",
                "label": "Conventions Reglementees"
            },
            {
                "href": "/audit/dossier-complet",
                "label": "Dossier Complet"
            },
            {
                "href": "/audit/dossier-travail",
                "label": "Dossier Travail"
            },
            {
                "href": "/audit/echantillonnage",
                "label": "Echantillonnage"
            },
            {
                "href": "/audit/fixed-assets",
                "label": "Fixed Assets"
            },
            {
                "href": "/audit/fixed-assets/print",
                "label": "Fixed Assets › Print"
            },
            {
                "href": "/audit/fixed-assets/print-labels",
                "label": "Fixed Assets › Print Labels"
            },
            {
                "href": "/audit/forensic",
                "label": "Forensic"
            },
            {
                "href": "/audit/forensique-jet",
                "label": "Forensique Jet"
            },
            {
                "href": "/audit/fraud-detection",
                "label": "Fraud Detection"
            },
            {
                "href": "/audit/groupe",
                "label": "Groupe"
            },
            {
                "href": "/audit/ia-risks",
                "label": "ia Risks"
            },
            {
                "href": "/audit/intelligence",
                "label": "Intelligence"
            },
            {
                "href": "/audit/methode",
                "label": "Methode"
            },
            {
                "href": "/audit/missions",
                "label": "Missions"
            },
            {
                "href": "/audit/prep-kit",
                "label": "Prep Kit"
            },
            {
                "href": "/audit/rapport-cac",
                "label": "Rapport Cac"
            },
            {
                "href": "/audit/remunerations-dirigeants",
                "label": "Remunerations Dirigeants"
            },
            {
                "href": "/audit/scanner-benford",
                "label": "Scanner Benford"
            },
            {
                "href": "/audit/score-risque",
                "label": "Score Risque"
            },
            {
                "href": "/audit/snip-to-source",
                "label": "Snip to Source"
            },
            {
                "href": "/audit/tie-out",
                "label": "Tie Out"
            }
        ]
    },
    {
        "nom": "Audit forensique",
        "pages": [
            {
                "href": "/audit-forensique",
                "label": "Audit forensique"
            }
        ]
    },
    {
        "nom": "Audit légal",
        "pages": [
            {
                "href": "/audit-legal",
                "label": "Audit légal"
            }
        ]
    },
    {
        "nom": "Aupcap",
        "pages": [
            {
                "href": "/aupcap/prevention",
                "label": "Prevention"
            }
        ]
    },
    {
        "nom": "Backoffice",
        "pages": [
            {
                "href": "/backoffice",
                "label": "Backoffice"
            }
        ]
    },
    {
        "nom": "Banque",
        "pages": [
            {
                "href": "/banking",
                "label": "Banque"
            },
            {
                "href": "/banque/import-universel",
                "label": "Import Universel"
            },
            {
                "href": "/banque/rapprochement-zero-touch",
                "label": "Rapprochement Zero Touch"
            }
        ]
    },
    {
        "nom": "Benchmarking",
        "pages": [
            {
                "href": "/benchmarking",
                "label": "Benchmarking"
            }
        ]
    },
    {
        "nom": "Bibliothèque",
        "pages": [
            {
                "href": "/library",
                "label": "Bibliothèque"
            },
            {
                "href": "/library/clause-bank",
                "label": "Clause Bank"
            },
            {
                "href": "/library/ohada-cite",
                "label": "Ohada Cite"
            }
        ]
    },
    {
        "nom": "Bibliothèque OHADA",
        "pages": [
            {
                "href": "/ohada-library",
                "label": "Bibliothèque OHADA"
            }
        ]
    },
    {
        "nom": "Business Intelligence",
        "pages": [
            {
                "href": "/bi",
                "label": "Business Intelligence"
            },
            {
                "href": "/bi/finthesis-reporting",
                "label": "Finthesis Reporting"
            },
            {
                "href": "/bi/sustainability",
                "label": "Sustainability"
            }
        ]
    },
    {
        "nom": "Cabinet",
        "pages": [
            {
                "href": "/cabinet/annuaire-confreres",
                "label": "Annuaire Confreres"
            },
            {
                "href": "/cabinet/benchmark-inter-cabinets",
                "label": "Benchmark Inter Cabinets"
            },
            {
                "href": "/cabinet/benchmark-sectoriel",
                "label": "Benchmark Sectoriel"
            },
            {
                "href": "/cabinet/encours",
                "label": "Encours"
            },
            {
                "href": "/cabinet/kpi-direction",
                "label": "Kpi Direction"
            },
            {
                "href": "/cabinet/opportunites",
                "label": "Opportunites"
            },
            {
                "href": "/cabinet/partner",
                "label": "Partner"
            },
            {
                "href": "/cabinet/rapport-dirigeant",
                "label": "Rapport Dirigeant"
            },
            {
                "href": "/cabinet/relances",
                "label": "Relances"
            },
            {
                "href": "/cabinet/rentabilite",
                "label": "Rentabilite"
            },
            {
                "href": "/cabinet/rentabilite-missions",
                "label": "Rentabilite Missions"
            }
        ]
    },
    {
        "nom": "Cabinet Indisponible",
        "pages": [
            {
                "href": "/cabinet-indisponible",
                "label": "Cabinet Indisponible"
            }
        ]
    },
    {
        "nom": "Cac",
        "pages": [
            {
                "href": "/cac/alerte",
                "label": "Alerte"
            },
            {
                "href": "/cac",
                "label": "Cac"
            },
            {
                "href": "/cac/calendrier",
                "label": "Calendrier"
            },
            {
                "href": "/cac/dossier-inspection",
                "label": "Dossier Inspection"
            },
            {
                "href": "/cac/dossiers",
                "label": "Dossiers"
            },
            {
                "href": "/cac/independance",
                "label": "Independance"
            },
            {
                "href": "/cac/qualite",
                "label": "Qualite"
            },
            {
                "href": "/cac/revelations",
                "label": "Revelations"
            }
        ]
    },
    {
        "nom": "Clients",
        "pages": [
            {
                "href": "/clients",
                "label": "Clients"
            },
            {
                "href": "/clients/new",
                "label": "New"
            },
            {
                "href": "/clients/rappels",
                "label": "Rappels"
            },
            {
                "href": "/clients/scoring",
                "label": "Scoring"
            },
            {
                "href": "/clients/synthese-mensuelle",
                "label": "Synthese Mensuelle"
            }
        ]
    },
    {
        "nom": "Cockpit",
        "pages": [
            {
                "href": "/cockpit",
                "label": "Cockpit"
            }
        ]
    },
    {
        "nom": "Collaboration",
        "pages": [
            {
                "href": "/collaboration/requests",
                "label": "Requests"
            },
            {
                "href": "/collaboration/triage",
                "label": "Triage"
            },
            {
                "href": "/collaboration/workspaces",
                "label": "Workspaces"
            }
        ]
    },
    {
        "nom": "Collecte",
        "pages": [
            {
                "href": "/ingest",
                "label": "Collecte"
            },
            {
                "href": "/ingest/connectors",
                "label": "Connectors"
            }
        ]
    },
    {
        "nom": "Collegue ia",
        "pages": [
            {
                "href": "/collegue-ia",
                "label": "Collegue ia"
            }
        ]
    },
    {
        "nom": "Commercial",
        "pages": [
            {
                "href": "/commercial/proposals",
                "label": "Proposals"
            },
            {
                "href": "/commercial/propositions-en-ligne",
                "label": "Propositions en Ligne"
            }
        ]
    },
    {
        "nom": "Communications",
        "pages": [
            {
                "href": "/communications",
                "label": "Communications"
            }
        ]
    },
    {
        "nom": "Comptabilité",
        "pages": [
            {
                "href": "/comptabilite/agent-cloture",
                "label": "Agent Cloture"
            },
            {
                "href": "/comptabilite/auto-imputation",
                "label": "Auto Imputation"
            },
            {
                "href": "/comptabilite/auxiliaire",
                "label": "Auxiliaire"
            },
            {
                "href": "/comptabilite/balance",
                "label": "Balance"
            },
            {
                "href": "/comptabilite/caisse",
                "label": "Caisse"
            },
            {
                "href": "/comptabilite/cloture-annuelle",
                "label": "Cloture Annuelle"
            },
            {
                "href": "/comptabilite/cloture-collaborative",
                "label": "Cloture Collaborative"
            },
            {
                "href": "/comptabilite/cloture-continue",
                "label": "Cloture Continue"
            },
            {
                "href": "/comptabilite/cloture-mensuelle",
                "label": "Cloture Mensuelle"
            },
            {
                "href": "/comptabilite",
                "label": "Comptabilité"
            },
            {
                "href": "/comptabilite/connecteurs-factures",
                "label": "Connecteurs Factures"
            },
            {
                "href": "/comptabilite/copilote-vocal",
                "label": "Copilote Vocal"
            },
            {
                "href": "/comptabilite/credit-bail",
                "label": "Credit Bail"
            },
            {
                "href": "/comptabilite/cut-off",
                "label": "Cut Off"
            },
            {
                "href": "/comptabilite/ecritures-recurrentes",
                "label": "Ecritures Recurrentes"
            },
            {
                "href": "/comptabilite/export-liasse",
                "label": "Export Liasse"
            },
            {
                "href": "/comptabilite/health-report",
                "label": "Health Report"
            },
            {
                "href": "/comptabilite/health-scores",
                "label": "Health Scores"
            },
            {
                "href": "/comptabilite/indemnites-fin-carriere",
                "label": "Indemnites Fin Carriere"
            },
            {
                "href": "/comptabilite/informel",
                "label": "Informel"
            },
            {
                "href": "/comptabilite/journal",
                "label": "Journal"
            },
            {
                "href": "/comptabilite/journal/consolidation",
                "label": "Journal › Consolidation"
            },
            {
                "href": "/comptabilite/journal/dossiers",
                "label": "Journal › Dossiers"
            },
            {
                "href": "/comptabilite/journal/editions",
                "label": "Journal › Editions"
            },
            {
                "href": "/comptabilite/journal/groupes",
                "label": "Journal › Groupes"
            },
            {
                "href": "/comptabilite/lettrage",
                "label": "Lettrage"
            },
            {
                "href": "/comptabilite/liasse-fiscale",
                "label": "Liasse Fiscale"
            },
            {
                "href": "/comptabilite/migration",
                "label": "Migration"
            },
            {
                "href": "/comptabilite/periodes",
                "label": "Periodes"
            },
            {
                "href": "/comptabilite/pieces-a-reclamer",
                "label": "Pieces a Reclamer"
            },
            {
                "href": "/comptabilite/production",
                "label": "Production"
            },
            {
                "href": "/comptabilite/rapprochement-bancaire",
                "label": "Rapprochement Bancaire"
            },
            {
                "href": "/comptabilite/rapprochement-ia",
                "label": "Rapprochement ia"
            },
            {
                "href": "/comptabilite/releves-bancaires",
                "label": "Releves Bancaires"
            },
            {
                "href": "/comptabilite/reporting",
                "label": "Reporting"
            },
            {
                "href": "/comptabilite/revision",
                "label": "Revision"
            },
            {
                "href": "/comptabilite/revision/print",
                "label": "Revision › Print"
            },
            {
                "href": "/comptabilite/revision-cycles",
                "label": "Revision Cycles"
            },
            {
                "href": "/comptabilite/revision-ia",
                "label": "Revision ia"
            },
            {
                "href": "/comptabilite/revue-analytique",
                "label": "Revue Analytique"
            },
            {
                "href": "/comptabilite/revue-imputations",
                "label": "Revue Imputations"
            },
            {
                "href": "/comptabilite/smt",
                "label": "Smt"
            },
            {
                "href": "/comptabilite/stocks",
                "label": "Stocks"
            },
            {
                "href": "/comptabilite/syscoa-migration",
                "label": "Syscoa Migration"
            },
            {
                "href": "/comptabilite/tableau-bord-pme",
                "label": "Tableau Bord Pme"
            },
            {
                "href": "/comptabilite/tpe-dashboard",
                "label": "Tpe Dashboard"
            },
            {
                "href": "/comptabilite/tpe-processing",
                "label": "Tpe Processing"
            }
        ]
    },
    {
        "nom": "Conditions",
        "pages": [
            {
                "href": "/conditions",
                "label": "Conditions"
            }
        ]
    },
    {
        "nom": "Confidentialite",
        "pages": [
            {
                "href": "/confidentialite",
                "label": "Confidentialite"
            }
        ]
    },
    {
        "nom": "Conformite",
        "pages": [
            {
                "href": "/conformite/dashboard",
                "label": "Dashboard"
            },
            {
                "href": "/conformite/regles",
                "label": "Regles"
            }
        ]
    },
    {
        "nom": "Conformité",
        "pages": [
            {
                "href": "/compliance",
                "label": "Conformité"
            },
            {
                "href": "/compliance/customs",
                "label": "Customs"
            },
            {
                "href": "/compliance/financial-crime",
                "label": "Financial Crime"
            },
            {
                "href": "/compliance/governance/heatmap",
                "label": "Governance › Heatmap"
            },
            {
                "href": "/compliance/id-verify",
                "label": "id Verify"
            },
            {
                "href": "/compliance/kyc",
                "label": "Kyc"
            },
            {
                "href": "/compliance/kyc-screening",
                "label": "Kyc Screening"
            },
            {
                "href": "/compliance/rbe",
                "label": "Rbe"
            },
            {
                "href": "/compliance/tax-audit",
                "label": "Tax Audit"
            },
            {
                "href": "/compliance/uemoa-score",
                "label": "Uemoa Score"
            }
        ]
    },
    {
        "nom": "Conseil",
        "pages": [
            {
                "href": "/conseil/audit-social",
                "label": "Audit Social"
            },
            {
                "href": "/conseil/choix-logiciel",
                "label": "Choix Logiciel"
            },
            {
                "href": "/conseil/credits",
                "label": "Credits"
            },
            {
                "href": "/conseil/daf",
                "label": "Daf"
            },
            {
                "href": "/conseil/diagnostic",
                "label": "Diagnostic"
            },
            {
                "href": "/conseil/lettre-mission",
                "label": "Lettre Mission"
            },
            {
                "href": "/conseil/point-mort",
                "label": "Point Mort"
            },
            {
                "href": "/conseil/previsions",
                "label": "Previsions"
            },
            {
                "href": "/conseil/projets",
                "label": "Projets"
            },
            {
                "href": "/conseil/recommandations",
                "label": "Recommandations"
            },
            {
                "href": "/conseil/remuneration-dirigeant",
                "label": "Remuneration Dirigeant"
            },
            {
                "href": "/conseil/retournement",
                "label": "Retournement"
            }
        ]
    },
    {
        "nom": "Corporate",
        "pages": [
            {
                "href": "/corporate/audit-assurance",
                "label": "Audit Assurance"
            },
            {
                "href": "/corporate/consolidation",
                "label": "Consolidation"
            },
            {
                "href": "/corporate/consolidation/audcif",
                "label": "Consolidation › Audcif"
            },
            {
                "href": "/corporate/conversion-ifrs",
                "label": "Conversion Ifrs"
            },
            {
                "href": "/corporate/entity-hub",
                "label": "Entity Hub"
            },
            {
                "href": "/corporate/entity-hub/print",
                "label": "Entity Hub › Print"
            },
            {
                "href": "/corporate/fusion",
                "label": "Fusion"
            },
            {
                "href": "/corporate/legal-archive",
                "label": "Legal Archive"
            },
            {
                "href": "/corporate/performance",
                "label": "Performance"
            }
        ]
    },
    {
        "nom": "Couverture",
        "pages": [
            {
                "href": "/couverture",
                "label": "Couverture"
            }
        ]
    },
    {
        "nom": "Data center",
        "pages": [
            {
                "href": "/data-center",
                "label": "Data center"
            }
        ]
    },
    {
        "nom": "Déclarations",
        "pages": [
            {
                "href": "/declarations",
                "label": "Déclarations"
            },
            {
                "href": "/declarations/e-depot",
                "label": "e Depot"
            }
        ]
    },
    {
        "nom": "Deconnexion",
        "pages": [
            {
                "href": "/deconnexion",
                "label": "Deconnexion"
            }
        ]
    },
    {
        "nom": "Decouvrir",
        "pages": [
            {
                "href": "/decouvrir",
                "label": "Decouvrir"
            }
        ]
    },
    {
        "nom": "Demandes",
        "pages": [
            {
                "href": "/demandes",
                "label": "Demandes"
            }
        ]
    },
    {
        "nom": "Dépenses",
        "pages": [
            {
                "href": "/expenses",
                "label": "Dépenses"
            }
        ]
    },
    {
        "nom": "Desinscription",
        "pages": [
            {
                "href": "/desinscription",
                "label": "Desinscription"
            }
        ]
    },
    {
        "nom": "Developpeurs",
        "pages": [
            {
                "href": "/developpeurs",
                "label": "Developpeurs"
            }
        ]
    },
    {
        "nom": "Diagnostic",
        "pages": [
            {
                "href": "/diagnostic",
                "label": "Diagnostic"
            }
        ]
    },
    {
        "nom": "Documentation",
        "pages": [
            {
                "href": "/documentation/brochure",
                "label": "Brochure"
            },
            {
                "href": "/documentation",
                "label": "Documentation"
            },
            {
                "href": "/documentation/full",
                "label": "Full"
            },
            {
                "href": "/documentation/full-manual",
                "label": "Full Manual"
            },
            {
                "href": "/documentation/full-manual/pdf-export",
                "label": "Full Manual › Pdf Export"
            },
            {
                "href": "/documentation/lettre",
                "label": "Lettre"
            },
            {
                "href": "/documentation/manuel",
                "label": "Manuel"
            },
            {
                "href": "/documentation/release-notes",
                "label": "Release Notes"
            },
            {
                "href": "/documentation/success-stories",
                "label": "Success Stories"
            },
            {
                "href": "/documentation/success-stories/pdf-export",
                "label": "Success Stories › Pdf Export"
            },
            {
                "href": "/documentation/training-catalog",
                "label": "Training Catalog"
            },
            {
                "href": "/documentation/training-manuals",
                "label": "Training Manuals"
            },
            {
                "href": "/documentation/training-manuals/pdf-export",
                "label": "Training Manuals › Pdf Export"
            },
            {
                "href": "/documentation/welcome-pack",
                "label": "Welcome Pack"
            }
        ]
    },
    {
        "nom": "Documents",
        "pages": [
            {
                "href": "/documents",
                "label": "Documents"
            },
            {
                "href": "/documents/generation",
                "label": "Generation"
            }
        ]
    },
    {
        "nom": "Données",
        "pages": [
            {
                "href": "/data/nexus-link",
                "label": "Nexus Link"
            }
        ]
    },
    {
        "nom": "Douanes",
        "pages": [
            {
                "href": "/douanes/simulateur",
                "label": "Simulateur"
            },
            {
                "href": "/douanes/simulateur/print",
                "label": "Simulateur › Print"
            },
            {
                "href": "/douanes/zlecaf",
                "label": "Zlecaf"
            }
        ]
    },
    {
        "nom": "Ebnl",
        "pages": [
            {
                "href": "/ebnl",
                "label": "Ebnl"
            }
        ]
    },
    {
        "nom": "Emails",
        "pages": [
            {
                "href": "/emails",
                "label": "Emails"
            }
        ]
    },
    {
        "nom": "États financiers",
        "pages": [
            {
                "href": "/etats-financiers/bilan",
                "label": "Bilan"
            },
            {
                "href": "/etats-financiers/config",
                "label": "Config"
            },
            {
                "href": "/etats-financiers",
                "label": "États financiers"
            },
            {
                "href": "/etats-financiers/import",
                "label": "Import"
            },
            {
                "href": "/etats-financiers/print/bilan",
                "label": "Print › Bilan"
            },
            {
                "href": "/etats-financiers/print/resultat",
                "label": "Print › Resultat"
            },
            {
                "href": "/etats-financiers/print/tft",
                "label": "Print › Tft"
            },
            {
                "href": "/etats-financiers/resultat",
                "label": "Resultat"
            },
            {
                "href": "/etats-financiers/tft",
                "label": "Tft"
            }
        ]
    },
    {
        "nom": "Expertise judiciaire",
        "pages": [
            {
                "href": "/expert-judiciaire",
                "label": "Expertise judiciaire"
            },
            {
                "href": "/expert-judiciaire/tribunaux",
                "label": "Tribunaux"
            }
        ]
    },
    {
        "nom": "Export FEC",
        "pages": [
            {
                "href": "/fec-export",
                "label": "Export FEC"
            }
        ]
    },
    {
        "nom": "Facturation",
        "pages": [
            {
                "href": "/billing",
                "label": "Facturation"
            },
            {
                "href": "/billing/new",
                "label": "New"
            },
            {
                "href": "/billing/recouvrement",
                "label": "Recouvrement"
            },
            {
                "href": "/billing/relances",
                "label": "Relances"
            }
        ]
    },
    {
        "nom": "Feuilles de temps",
        "pages": [
            {
                "href": "/timesheets",
                "label": "Feuilles de temps"
            }
        ]
    },
    {
        "nom": "Financement",
        "pages": [
            {
                "href": "/financement/affacturage",
                "label": "Affacturage"
            },
            {
                "href": "/financement/demandes",
                "label": "Demandes"
            },
            {
                "href": "/financement",
                "label": "Financement"
            },
            {
                "href": "/financement/guichets",
                "label": "Guichets"
            },
            {
                "href": "/financement/investisseurs",
                "label": "Investisseurs"
            }
        ]
    },
    {
        "nom": "Fintech",
        "pages": [
            {
                "href": "/fintech/credit",
                "label": "Credit"
            },
            {
                "href": "/fintech/credit-bceao",
                "label": "Credit Bceao"
            },
            {
                "href": "/fintech/encaissement-liens",
                "label": "Encaissement Liens"
            },
            {
                "href": "/fintech/marketplace",
                "label": "Marketplace"
            },
            {
                "href": "/fintech/mobile-money",
                "label": "Mobile Money"
            },
            {
                "href": "/fintech/payments",
                "label": "Payments"
            },
            {
                "href": "/fintech/scoring",
                "label": "Scoring"
            },
            {
                "href": "/fintech/scoring-pme",
                "label": "Scoring Pme"
            },
            {
                "href": "/fintech/warrants",
                "label": "Warrants"
            }
        ]
    },
    {
        "nom": "Fiscalité",
        "pages": [
            {
                "href": "/fiscalite/alertes-loi-finances",
                "label": "Alertes Loi Finances"
            },
            {
                "href": "/fiscalite/assistant-source",
                "label": "Assistant Source"
            },
            {
                "href": "/fiscalite/attestation-brs",
                "label": "Attestation Brs"
            },
            {
                "href": "/fiscalite/cadrage-tva",
                "label": "Cadrage Tva"
            },
            {
                "href": "/fiscalite/calendrier-dossier",
                "label": "Calendrier Dossier"
            },
            {
                "href": "/fiscalite/code-investissements",
                "label": "Code Investissements"
            },
            {
                "href": "/fiscalite/comparateur-regional",
                "label": "Comparateur Regional"
            },
            {
                "href": "/fiscalite/controle-defense",
                "label": "Controle Defense"
            },
            {
                "href": "/fiscalite/conventions",
                "label": "Conventions"
            },
            {
                "href": "/fiscalite/declaration-tva",
                "label": "Declaration Tva"
            },
            {
                "href": "/fiscalite/deficits-reportables",
                "label": "Deficits Reportables"
            },
            {
                "href": "/fiscalite/dividendes-ircm",
                "label": "Dividendes Ircm"
            },
            {
                "href": "/fiscalite/drop-zone",
                "label": "Drop Zone"
            },
            {
                "href": "/fiscalite/efacture-reception",
                "label": "Efacture Reception"
            },
            {
                "href": "/fiscalite/facturation-electronique",
                "label": "Facturation Electronique"
            },
            {
                "href": "/fiscalite/fec",
                "label": "Fec"
            },
            {
                "href": "/fiscalite",
                "label": "Fiscalité"
            },
            {
                "href": "/fiscalite/local-file-pt",
                "label": "Local File pt"
            },
            {
                "href": "/fiscalite/loi-finances",
                "label": "Loi Finances"
            },
            {
                "href": "/fiscalite/matrice-risques",
                "label": "Matrice Risques"
            },
            {
                "href": "/fiscalite/obligations",
                "label": "Obligations"
            },
            {
                "href": "/fiscalite/obligations-pays",
                "label": "Obligations Pays"
            },
            {
                "href": "/fiscalite/optimisation-scenarios",
                "label": "Optimisation Scenarios"
            },
            {
                "href": "/fiscalite/optimization",
                "label": "Optimization"
            },
            {
                "href": "/fiscalite/prix-transfert",
                "label": "Prix Transfert"
            },
            {
                "href": "/fiscalite/prorata-tva",
                "label": "Prorata Tva"
            },
            {
                "href": "/fiscalite/quittance-ocr",
                "label": "Quittance Ocr"
            },
            {
                "href": "/fiscalite/resultat-fiscal",
                "label": "Resultat Fiscal"
            },
            {
                "href": "/fiscalite/scanner-predictif",
                "label": "Scanner Predictif"
            },
            {
                "href": "/fiscalite/sentinelle",
                "label": "Sentinelle"
            },
            {
                "href": "/fiscalite/tva-uemoa",
                "label": "Tva Uemoa"
            },
            {
                "href": "/fiscalite/validateur-edi",
                "label": "Validateur Edi"
            },
            {
                "href": "/fiscalite/visa-etats-financiers",
                "label": "Visa Etats Financiers"
            }
        ]
    },
    {
        "nom": "Formation",
        "pages": [
            {
                "href": "/training/academy",
                "label": "Academy"
            },
            {
                "href": "/training/catalog",
                "label": "Catalog"
            },
            {
                "href": "/training/certificates",
                "label": "Certificates"
            },
            {
                "href": "/training/community",
                "label": "Community"
            },
            {
                "href": "/training/courses",
                "label": "Courses"
            },
            {
                "href": "/training/instructors",
                "label": "Instructors"
            },
            {
                "href": "/training/quiz",
                "label": "Quiz"
            },
            {
                "href": "/training/roadmaps",
                "label": "Roadmaps"
            }
        ]
    },
    {
        "nom": "Formes Juridiques",
        "pages": [
            {
                "href": "/formes-juridiques",
                "label": "Formes Juridiques"
            }
        ]
    },
    {
        "nom": "Gouvernance",
        "pages": [
            {
                "href": "/governance",
                "label": "Gouvernance"
            }
        ]
    },
    {
        "nom": "Inbox",
        "pages": [
            {
                "href": "/inbox",
                "label": "Inbox"
            }
        ]
    },
    {
        "nom": "Inventaire",
        "pages": [
            {
                "href": "/inventaire",
                "label": "Inventaire"
            }
        ]
    },
    {
        "nom": "Investissement",
        "pages": [
            {
                "href": "/investment",
                "label": "Investissement"
            }
        ]
    },
    {
        "nom": "Juridique",
        "pages": [
            {
                "href": "/legal/actes",
                "label": "Actes"
            },
            {
                "href": "/legal/ag-generator",
                "label": "ag Generator"
            },
            {
                "href": "/legal/controleur-legalite",
                "label": "Controleur Legalite"
            },
            {
                "href": "/legal/drafting",
                "label": "Drafting"
            },
            {
                "href": "/legal/reconstitution-capitaux-propres",
                "label": "Reconstitution Capitaux Propres"
            },
            {
                "href": "/legal/recouvrement",
                "label": "Recouvrement"
            }
        ]
    },
    {
        "nom": "KYC",
        "pages": [
            {
                "href": "/kyc",
                "label": "KYC"
            }
        ]
    },
    {
        "nom": "Lettres de mission",
        "pages": [
            {
                "href": "/lettres-mission",
                "label": "Lettres de mission"
            },
            {
                "href": "/lettres-mission/new",
                "label": "New"
            }
        ]
    },
    {
        "nom": "Liasse",
        "pages": [
            {
                "href": "/liasse/bouclage",
                "label": "Bouclage"
            },
            {
                "href": "/liasse/mapping",
                "label": "Mapping"
            },
            {
                "href": "/liasse/rapport-gestion",
                "label": "Rapport Gestion"
            },
            {
                "href": "/liasse/validateur-coherence",
                "label": "Validateur Coherence"
            }
        ]
    },
    {
        "nom": "Liasse fiscale",
        "pages": [
            {
                "href": "/liasse-fiscale",
                "label": "Liasse fiscale"
            }
        ]
    },
    {
        "nom": "Login",
        "pages": [
            {
                "href": "/login",
                "label": "Login"
            }
        ]
    },
    {
        "nom": "Mentions Legales",
        "pages": [
            {
                "href": "/mentions-legales",
                "label": "Mentions Legales"
            }
        ]
    },
    {
        "nom": "Mes Espaces",
        "pages": [
            {
                "href": "/mes-espaces",
                "label": "Mes Espaces"
            }
        ]
    },
    {
        "nom": "Messagerie",
        "pages": [
            {
                "href": "/messagerie",
                "label": "Messagerie"
            }
        ]
    },
    {
        "nom": "Missions",
        "pages": [
            {
                "href": "/missions/boni-mali",
                "label": "Boni Mali"
            },
            {
                "href": "/missions/budget",
                "label": "Budget"
            },
            {
                "href": "/missions/budget-sentinel",
                "label": "Budget Sentinel"
            },
            {
                "href": "/missions/changements",
                "label": "Changements"
            },
            {
                "href": "/missions/creation",
                "label": "Creation"
            },
            {
                "href": "/missions",
                "label": "Missions"
            },
            {
                "href": "/missions/new",
                "label": "New"
            },
            {
                "href": "/missions/planning",
                "label": "Planning"
            },
            {
                "href": "/missions/rentabilite-dossiers",
                "label": "Rentabilite Dossiers"
            },
            {
                "href": "/missions/timesheets",
                "label": "Timesheets"
            }
        ]
    },
    {
        "nom": "Mobile",
        "pages": [
            {
                "href": "/mobile",
                "label": "Mobile"
            }
        ]
    },
    {
        "nom": "Mobile Money",
        "pages": [
            {
                "href": "/mobile-money/bulk-payout",
                "label": "Bulk Payout"
            },
            {
                "href": "/mobile-money/import-releve",
                "label": "Import Releve"
            },
            {
                "href": "/mobile-money",
                "label": "Mobile Money"
            },
            {
                "href": "/mobile-money/rapprochement",
                "label": "Rapprochement"
            }
        ]
    },
    {
        "nom": "Mot de Passe Oublie",
        "pages": [
            {
                "href": "/mot-de-passe-oublie",
                "label": "Mot de Passe Oublie"
            }
        ]
    },
    {
        "nom": "Nexus fiscal",
        "pages": [
            {
                "href": "/nexus-fiscal",
                "label": "Nexus fiscal"
            }
        ]
    },
    {
        "nom": "Nexus Go",
        "pages": [
            {
                "href": "/nexus-go",
                "label": "Nexus Go"
            }
        ]
    },
    {
        "nom": "Nexus IA",
        "pages": [
            {
                "href": "/nexus/chat",
                "label": "Chat"
            },
            {
                "href": "/nexus",
                "label": "Nexus IA"
            },
            {
                "href": "/nexus/whatsapp",
                "label": "Whatsapp"
            }
        ]
    },
    {
        "nom": "Nexus juridique",
        "pages": [
            {
                "href": "/nexus-legal",
                "label": "Nexus juridique"
            }
        ]
    },
    {
        "nom": "Notes de frais",
        "pages": [
            {
                "href": "/expense-notes",
                "label": "Notes de frais"
            }
        ]
    },
    {
        "nom": "Numérisation",
        "pages": [
            {
                "href": "/scan",
                "label": "Numérisation"
            }
        ]
    },
    {
        "nom": "Onboarding",
        "pages": [
            {
                "href": "/onboarding/digital",
                "label": "Digital"
            },
            {
                "href": "/onboarding",
                "label": "Onboarding"
            }
        ]
    },
    {
        "nom": "Outils",
        "pages": [
            {
                "href": "/outils",
                "label": "Outils"
            }
        ]
    },
    {
        "nom": "Paie",
        "pages": [
            {
                "href": "/payroll/anomaly-detection",
                "label": "Anomaly Detection"
            },
            {
                "href": "/payroll/avances",
                "label": "Avances"
            },
            {
                "href": "/payroll/cadrage",
                "label": "Cadrage"
            },
            {
                "href": "/payroll/comptabilite",
                "label": "Comptabilite"
            },
            {
                "href": "/payroll/espace-salaries",
                "label": "Espace Salaries"
            },
            {
                "href": "/payroll/indemnites",
                "label": "Indemnites"
            },
            {
                "href": "/payroll",
                "label": "Paie"
            },
            {
                "href": "/payroll/parametres-pays",
                "label": "Parametres Pays"
            }
        ]
    },
    {
        "nom": "Paramètres",
        "pages": [
            {
                "href": "/settings/admin",
                "label": "Admin"
            },
            {
                "href": "/settings/ai",
                "label": "ai"
            },
            {
                "href": "/settings/api-keys",
                "label": "Api Keys"
            },
            {
                "href": "/settings/cabinet",
                "label": "Cabinet"
            },
            {
                "href": "/settings/connecteurs",
                "label": "Connecteurs"
            },
            {
                "href": "/settings/double-authentification",
                "label": "Double Authentification"
            },
            {
                "href": "/settings/journal-connexions",
                "label": "Journal Connexions"
            },
            {
                "href": "/settings",
                "label": "Paramètres"
            },
            {
                "href": "/settings/securite-cabinet",
                "label": "Securite Cabinet"
            },
            {
                "href": "/settings/security",
                "label": "Security"
            }
        ]
    },
    {
        "nom": "Parcours",
        "pages": [
            {
                "href": "/parcours",
                "label": "Parcours"
            }
        ]
    },
    {
        "nom": "Partenaires",
        "pages": [
            {
                "href": "/partenaires",
                "label": "Partenaires"
            }
        ]
    },
    {
        "nom": "Pieces",
        "pages": [
            {
                "href": "/pieces/smart-ingestion",
                "label": "Smart Ingestion"
            }
        ]
    },
    {
        "nom": "Pilotage",
        "pages": [
            {
                "href": "/management/capacity-planning",
                "label": "Capacity Planning"
            },
            {
                "href": "/management/controlling",
                "label": "Controlling"
            },
            {
                "href": "/management/practice",
                "label": "Practice"
            }
        ]
    },
    {
        "nom": "Plan",
        "pages": [
            {
                "href": "/plan",
                "label": "Plan"
            }
        ]
    },
    {
        "nom": "Portail client",
        "pages": [
            {
                "href": "/portal/custom-dashboard",
                "label": "Custom Dashboard"
            },
            {
                "href": "/portal/dashboard",
                "label": "Dashboard"
            },
            {
                "href": "/portal",
                "label": "Portail client"
            },
            {
                "href": "/portal/saisie",
                "label": "Saisie"
            },
            {
                "href": "/portal/tpe-client",
                "label": "Tpe Client"
            }
        ]
    },
    {
        "nom": "Préparation",
        "pages": [
            {
                "href": "/preparation",
                "label": "Préparation"
            }
        ]
    },
    {
        "nom": "Présentation",
        "pages": [
            {
                "href": "/presentation",
                "label": "Présentation"
            }
        ]
    },
    {
        "nom": "Procédures",
        "pages": [
            {
                "href": "/procedures",
                "label": "Procédures"
            }
        ]
    },
    {
        "nom": "Production",
        "pages": [
            {
                "href": "/production/analytics",
                "label": "Analytics"
            },
            {
                "href": "/production/dashboard",
                "label": "Dashboard"
            },
            {
                "href": "/production/planning",
                "label": "Planning"
            },
            {
                "href": "/production",
                "label": "Production"
            }
        ]
    },
    {
        "nom": "Prospects",
        "pages": [
            {
                "href": "/prospects",
                "label": "Prospects"
            }
        ]
    },
    {
        "nom": "Qualite Cabinet",
        "pages": [
            {
                "href": "/qualite-cabinet",
                "label": "Qualite Cabinet"
            }
        ]
    },
    {
        "nom": "Rapprochement bancaire",
        "pages": [
            {
                "href": "/bank-reconciliation",
                "label": "Rapprochement bancaire"
            }
        ]
    },
    {
        "nom": "Recouvrement",
        "pages": [
            {
                "href": "/recouvrement/relances-mobile-money",
                "label": "Relances Mobile Money"
            }
        ]
    },
    {
        "nom": "Rédaction",
        "pages": [
            {
                "href": "/writing",
                "label": "Rédaction"
            }
        ]
    },
    {
        "nom": "Regionalisation",
        "pages": [
            {
                "href": "/regionalisation",
                "label": "Regionalisation"
            }
        ]
    },
    {
        "nom": "Reporting",
        "pages": [
            {
                "href": "/reporting/mensuel",
                "label": "Mensuel"
            },
            {
                "href": "/reporting/pdf-generator",
                "label": "Pdf Generator"
            },
            {
                "href": "/reporting/plaquette-annuelle",
                "label": "Plaquette Annuelle"
            },
            {
                "href": "/reporting",
                "label": "Reporting"
            }
        ]
    },
    {
        "nom": "rh",
        "pages": [
            {
                "href": "/rh/competences",
                "label": "Competences"
            },
            {
                "href": "/rh/conges",
                "label": "Conges"
            },
            {
                "href": "/rh/couts",
                "label": "Couts"
            },
            {
                "href": "/rh/evaluations",
                "label": "Evaluations"
            },
            {
                "href": "/rh/formations",
                "label": "Formations"
            },
            {
                "href": "/rh/paie",
                "label": "Paie"
            },
            {
                "href": "/rh/parametres",
                "label": "Parametres"
            },
            {
                "href": "/rh/remuneration",
                "label": "Remuneration"
            },
            {
                "href": "/rh",
                "label": "rh"
            },
            {
                "href": "/rh/tableau-de-bord",
                "label": "Tableau de Bord"
            }
        ]
    },
    {
        "nom": "Saisie des temps",
        "pages": [
            {
                "href": "/time-entry",
                "label": "Saisie des temps"
            }
        ]
    },
    {
        "nom": "Secretariat",
        "pages": [
            {
                "href": "/secretariat/accueil",
                "label": "Accueil"
            },
            {
                "href": "/secretariat/appels",
                "label": "Appels"
            },
            {
                "href": "/secretariat/archivage",
                "label": "Archivage"
            },
            {
                "href": "/secretariat/charge",
                "label": "Charge"
            },
            {
                "href": "/secretariat/controle",
                "label": "Controle"
            },
            {
                "href": "/secretariat/courrier",
                "label": "Courrier"
            },
            {
                "href": "/secretariat/depots",
                "label": "Depots"
            },
            {
                "href": "/secretariat/forfaits",
                "label": "Forfaits"
            },
            {
                "href": "/secretariat/modeles",
                "label": "Modeles"
            },
            {
                "href": "/secretariat/questions",
                "label": "Questions"
            },
            {
                "href": "/secretariat/rendez-vous",
                "label": "Rendez Vous"
            },
            {
                "href": "/secretariat",
                "label": "Secretariat"
            }
        ]
    },
    {
        "nom": "Secteur Public",
        "pages": [
            {
                "href": "/secteur-public",
                "label": "Secteur Public"
            }
        ]
    },
    {
        "nom": "Secteurs",
        "pages": [
            {
                "href": "/industries/manufacturing",
                "label": "Manufacturing"
            },
            {
                "href": "/industries/manufacturing/costing",
                "label": "Manufacturing › Costing"
            },
            {
                "href": "/industries/manufacturing/machinery",
                "label": "Manufacturing › Machinery"
            },
            {
                "href": "/secteurs/packs",
                "label": "Packs"
            }
        ]
    },
    {
        "nom": "Securite",
        "pages": [
            {
                "href": "/securite",
                "label": "Securite"
            }
        ]
    },
    {
        "nom": "Signature",
        "pages": [
            {
                "href": "/signature/lettres-mission",
                "label": "Lettres Mission"
            },
            {
                "href": "/signature",
                "label": "Signature"
            }
        ]
    },
    {
        "nom": "Signatures",
        "pages": [
            {
                "href": "/signatures",
                "label": "Signatures"
            }
        ]
    },
    {
        "nom": "Simulateur",
        "pages": [
            {
                "href": "/simulator",
                "label": "Simulateur"
            }
        ]
    },
    {
        "nom": "Statut",
        "pages": [
            {
                "href": "/statut",
                "label": "Statut"
            }
        ]
    },
    {
        "nom": "Stratégie",
        "pages": [
            {
                "href": "/strategy/business-plan",
                "label": "Business Plan"
            },
            {
                "href": "/strategy/devises",
                "label": "Devises"
            },
            {
                "href": "/strategy/fiscal-mirror",
                "label": "Fiscal Mirror"
            },
            {
                "href": "/strategy/fonds-impact",
                "label": "Fonds Impact"
            },
            {
                "href": "/strategy/fundraising",
                "label": "Fundraising"
            },
            {
                "href": "/strategy/radar",
                "label": "Radar"
            },
            {
                "href": "/strategy/risque-change",
                "label": "Risque Change"
            },
            {
                "href": "/strategy/simulator",
                "label": "Simulator"
            },
            {
                "href": "/strategy/wealth",
                "label": "Wealth"
            },
            {
                "href": "/strategy/zone-franche",
                "label": "Zone Franche"
            }
        ]
    },
    {
        "nom": "Supervision",
        "pages": [
            {
                "href": "/supervision",
                "label": "Supervision"
            },
            {
                "href": "/supervision/timeline",
                "label": "Timeline"
            }
        ]
    },
    {
        "nom": "Tableau de Bord Essai",
        "pages": [
            {
                "href": "/tableau-de-bord-essai",
                "label": "Tableau de Bord Essai"
            }
        ]
    },
    {
        "nom": "Tableaux de bord",
        "pages": [
            {
                "href": "/dashboard/confidentiel",
                "label": "Confidentiel"
            },
            {
                "href": "/dashboard/executive",
                "label": "Executive"
            },
            {
                "href": "/dashboard/morning-brief",
                "label": "Morning Brief"
            },
            {
                "href": "/dashboard/partner",
                "label": "Partner"
            },
            {
                "href": "/dashboard/relance-whatsapp",
                "label": "Relance Whatsapp"
            },
            {
                "href": "/dashboard",
                "label": "Tableaux de bord"
            },
            {
                "href": "/dashboard/whatsapp-bot",
                "label": "Whatsapp Bot"
            }
        ]
    },
    {
        "nom": "Tarifs",
        "pages": [
            {
                "href": "/tarifs",
                "label": "Tarifs"
            }
        ]
    },
    {
        "nom": "Tresorerie",
        "pages": [
            {
                "href": "/tresorerie/cfo-stress-test",
                "label": "Cfo Stress Test"
            },
            {
                "href": "/tresorerie/previsionnel",
                "label": "Previsionnel"
            }
        ]
    },
    {
        "nom": "Univers",
        "pages": [
            {
                "href": "/univers",
                "label": "Univers"
            }
        ]
    },
    {
        "nom": "Valorisation",
        "pages": [
            {
                "href": "/valorisation/transmission",
                "label": "Transmission"
            },
            {
                "href": "/valorisation/transmission/print",
                "label": "Transmission › Print"
            },
            {
                "href": "/valorisation",
                "label": "Valorisation"
            }
        ]
    },
    {
        "nom": "Verifier Certificat",
        "pages": [
            {
                "href": "/verifier-certificat",
                "label": "Verifier Certificat"
            }
        ]
    },
    {
        "nom": "Workflows",
        "pages": [
            {
                "href": "/workflows",
                "label": "Workflows"
            }
        ]
    }
];

/** Liste à plat de tous les écrans inventoriés. */
export const TOUS_LES_ECRANS: Ecran[] = SECTIONS_NAVIGATION.flatMap((s) => s.pages);
