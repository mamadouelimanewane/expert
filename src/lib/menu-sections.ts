/**
 * Ordonnancement contextuel du menu latéral.
 *
 * Le menu est une liste plate d'en-têtes de section et de liens. La section
 * qui contient l'écran ouvert est placée en tête (sur /comptabilite/production
 * on voit d'abord « Production comptable »), les autres conservent leur
 * ordre. Un filtre textuel, tolérant aux accents, ne garde que les liens
 * correspondants avec l'en-tête de leur section.
 */
export type EntreeMenu = { header: string; label?: never; href?: never } | { label: string; href: string; header?: never; icon?: unknown };

export const normaliserTexte = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Le href le plus long qui préfixe l'URL courante (/clients/123 → /clients). */
export function hrefActif<T extends EntreeMenu>(entrees: T[], pathname: string): string | null {
    return entrees
        .filter((i): i is T & { href: string } => !!i.href && (pathname === i.href || pathname.startsWith(i.href + "/")))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

/**
 * Écrans absents du menu (et sans lien du menu en préfixe) → section à
 * afficher en tête. Le préfixe le plus long l'emporte. Couverture vérifiée
 * par tests/menu-sections.test.ts sur l'inventaire complet de src/app.
 */
/** Les 12 modules de Cabinet 360, dans l'ordre de la barre latérale : le cœur de métier d'abord. */
export const MODULES_CABINET = ["PRODUCTION COMPTABLE", "CLÔTURE & ÉTATS FINANCIERS", "FISCALITÉ, PAIE & SOCIAL", "AUDIT & COMMISSARIAT AUX COMPTES", "CLIENTS & RELATION", "MISSIONS & HONORAIRES", "PILOTAGE DU CABINET", "CONSEIL & STRATÉGIE", "GRANDES ENTREPRISES & GROUPES", "TPE, MOBILE MONEY & FINTECH", "AGENTS IA", "PLATEFORME, SÉCURITÉ & MIGRATION"] as const;

/** Range les sections d'un menu plat (en-têtes + liens) dans l'ordre de MODULES_CABINET : le cœur de métier d'abord. */
export function ordonnerSections<T extends { header?: string }>(entrees: T[], ordre: readonly string[] = MODULES_CABINET): T[] {
    const sections: T[][] = [];
    for (const x of entrees) { if (x.header !== undefined) sections.push([x]); else sections[sections.length - 1]?.push(x); }
    const rang = (h?: string) => { const i = ordre.indexOf(h ?? ""); return i < 0 ? ordre.length : i; };
    return sections.sort((a, b) => rang(a[0].header) - rang(b[0].header)).flat();
}

/**
 * Titre affiché pour chaque section de la barre latérale. Les en-têtes internes sont en capitales ;
 * la barre les affichait sous d'anciens noms qui n'existaient plus, si bien que les douze sections
 * apparaissaient toutes sous le même titre « Plateforme et paramètres ».
 */
export const LIBELLES_SECTIONS: Record<string, string> = {
    "PILOTAGE DU CABINET": "Pilotage du cabinet",
    "CLIENTS & RELATION": "Clients et relation",
    "MISSIONS & HONORAIRES": "Missions et honoraires",
    "AGENTS IA": "Assistants IA",
    "PRODUCTION COMPTABLE": "Tenue comptable",
    "CLÔTURE & ÉTATS FINANCIERS": "Clôture et états financiers",
    "FISCALITÉ, PAIE & SOCIAL": "Fiscalité, paie et social",
    "AUDIT & COMMISSARIAT AUX COMPTES": "Audit et commissariat aux comptes",
    "GRANDES ENTREPRISES & GROUPES": "Groupes et juridique",
    "CONSEIL & STRATÉGIE": "Conseil et financement",
    "TPE, MOBILE MONEY & FINTECH": "TPE et mobile money",
    "PLATEFORME, SÉCURITÉ & MIGRATION": "Paramètres et aide",
};
export const libelleSection = (header: string) => LIBELLES_SECTIONS[header] ?? header.charAt(0) + header.slice(1).toLowerCase();

export const SECTION_PAR_PREFIXE: [string, string][] = [
    // Pilotage du cabinet
    ["/cabinet", "PILOTAGE DU CABINET"], ["/secretariat", "PILOTAGE DU CABINET"], ["/dashboard", "PILOTAGE DU CABINET"], ["/agenda", "PILOTAGE DU CABINET"], ["/supervision", "PILOTAGE DU CABINET"],
    ["/regionalisation", "PILOTAGE DU CABINET"], ["/inbox", "PILOTAGE DU CABINET"], ["/workflows", "PILOTAGE DU CABINET"], ["/procedures", "PILOTAGE DU CABINET"],
    ["/management", "PILOTAGE DU CABINET"], ["/expenses", "PILOTAGE DU CABINET"], ["/expense-notes", "PILOTAGE DU CABINET"], ["/writing", "PILOTAGE DU CABINET"],
    ["/presentation", "PILOTAGE DU CABINET"], ["/mobile", "PILOTAGE DU CABINET"], ["/preparation", "PILOTAGE DU CABINET"],
    ["/univers", "PILOTAGE DU CABINET"], ["/parcours", "PILOTAGE DU CABINET"], ["/aide", "PLATEFORME, SÉCURITÉ & MIGRATION"],
    // Clients & relation
    ["/collaboration", "CLIENTS & RELATION"], ["/communications", "CLIENTS & RELATION"], ["/emails", "CLIENTS & RELATION"], ["/messagerie", "CLIENTS & RELATION"],
    ["/annuaire", "CLIENTS & RELATION"], ["/demandes", "CLIENTS & RELATION"], ["/onboarding", "CLIENTS & RELATION"],
    // Missions & honoraires
    ["/time-entry", "MISSIONS & HONORAIRES"], ["/missions", "MISSIONS & HONORAIRES"], ["/prospects", "MISSIONS & HONORAIRES"], ["/commercial", "MISSIONS & HONORAIRES"],
    ["/appels-offres", "MISSIONS & HONORAIRES"], ["/signature", "MISSIONS & HONORAIRES"], ["/signatures", "MISSIONS & HONORAIRES"],
    // Agents ia
    ["/agents", "AGENTS IA"], ["/collegue-ia", "AGENTS IA"], ["/nexus", "AGENTS IA"], ["/nexus-legal", "AGENTS IA"],
    ["/nexus-go", "AGENTS IA"], ["/assistant", "AGENTS IA"], ["/data/nexus-link", "AGENTS IA"],
    // Production comptable
    ["/cockpit", "PRODUCTION COMPTABLE"], ["/tresorerie", "PRODUCTION COMPTABLE"], ["/banque", "PRODUCTION COMPTABLE"], ["/pieces", "PRODUCTION COMPTABLE"],
    ["/comptabilite", "PRODUCTION COMPTABLE"], ["/ebnl", "PRODUCTION COMPTABLE"], ["/secteur-public", "PRODUCTION COMPTABLE"], ["/formes-juridiques", "PRODUCTION COMPTABLE"], ["/production", "PRODUCTION COMPTABLE"], ["/fec-export", "PRODUCTION COMPTABLE"], ["/analytique", "PRODUCTION COMPTABLE"],
    ["/scan", "PRODUCTION COMPTABLE"], ["/ingest", "PRODUCTION COMPTABLE"], ["/bank-reconciliation", "PRODUCTION COMPTABLE"], ["/reporting", "PRODUCTION COMPTABLE"],
    ["/simulator", "PRODUCTION COMPTABLE"], ["/industries", "PRODUCTION COMPTABLE"], ["/data", "PRODUCTION COMPTABLE"], ["/data-center", "PRODUCTION COMPTABLE"],
    ["/diagnostic", "PRODUCTION COMPTABLE"],
    // Clôture & états financiers
    ["/liasse", "CLÔTURE & ÉTATS FINANCIERS"], ["/liasse-fiscale", "CLÔTURE & ÉTATS FINANCIERS"], ["/comptabilite/cloture-mensuelle", "CLÔTURE & ÉTATS FINANCIERS"], ["/comptabilite/cloture-annuelle", "CLÔTURE & ÉTATS FINANCIERS"],
    ["/comptabilite/cloture-collaborative", "CLÔTURE & ÉTATS FINANCIERS"], ["/comptabilite/etats-financiers", "CLÔTURE & ÉTATS FINANCIERS"], ["/comptabilite/export-liasse", "CLÔTURE & ÉTATS FINANCIERS"], ["/comptabilite/liasse-fiscale", "CLÔTURE & ÉTATS FINANCIERS"],
    ["/etats-financiers", "CLÔTURE & ÉTATS FINANCIERS"],
    // Fiscalité, paie & social
    ["/payroll", "FISCALITÉ, PAIE & SOCIAL"], ["/fiscalite", "FISCALITÉ, PAIE & SOCIAL"], ["/declarations", "FISCALITÉ, PAIE & SOCIAL"], ["/nexus-fiscal", "FISCALITÉ, PAIE & SOCIAL"],
    ["/ohada-library", "FISCALITÉ, PAIE & SOCIAL"], ["/library", "FISCALITÉ, PAIE & SOCIAL"],
    // Audit & commissariat aux comptes
    ["/cac", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/aupcap", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/conformite", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/audit-forensique", "AUDIT & COMMISSARIAT AUX COMPTES"],
    ["/audit-legal", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/inventaire", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/compliance", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/qualite-cabinet", "AUDIT & COMMISSARIAT AUX COMPTES"],
    ["/kyc", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/expert-judiciaire", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/legal", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/corporate/audit-assurance", "AUDIT & COMMISSARIAT AUX COMPTES"],
    ["/corporate/legal-archive", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/audit/circularisation", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/audit/rapport-cac", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/audit/dossier-complet", "AUDIT & COMMISSARIAT AUX COMPTES"],
    ["/audit/ai-reasoning", "AUDIT & COMMISSARIAT AUX COMPTES"], ["/audit", "AUDIT & COMMISSARIAT AUX COMPTES"],
    // Grandes entreprises & groupes
    ["/corporate", "GRANDES ENTREPRISES & GROUPES"], ["/comptabilite/consolidation", "GRANDES ENTREPRISES & GROUPES"], ["/consolidation", "GRANDES ENTREPRISES & GROUPES"],
    // Conseil & stratégie
    ["/benchmarking", "CONSEIL & STRATÉGIE"], ["/strategy", "CONSEIL & STRATÉGIE"], ["/analysis", "CONSEIL & STRATÉGIE"], ["/valorisation", "CONSEIL & STRATÉGIE"],
    ["/advisory", "CONSEIL & STRATÉGIE"], ["/conseil", "CONSEIL & STRATÉGIE"], ["/financement", "CONSEIL & STRATÉGIE"], ["/credit-insights", "CONSEIL & STRATÉGIE"],
    // Personnel du cabinet
    ["/rh", "PILOTAGE DU CABINET"],
    // Tpe, mobile money & fintech
    ["/fintech", "TPE, MOBILE MONEY & FINTECH"], ["/douanes", "TPE, MOBILE MONEY & FINTECH"], ["/accompagnement", "TPE, MOBILE MONEY & FINTECH"], ["/recouvrement", "TPE, MOBILE MONEY & FINTECH"],
    ["/comptabilite/tpe-dashboard", "TPE, MOBILE MONEY & FINTECH"], ["/comptabilite/tpe-processing", "TPE, MOBILE MONEY & FINTECH"], ["/comptabilite/informel", "TPE, MOBILE MONEY & FINTECH"], ["/dashboard/whatsapp-bot", "TPE, MOBILE MONEY & FINTECH"],
    ["/comptabilite/pieces-a-reclamer", "TPE, MOBILE MONEY & FINTECH"], ["/mobile-money", "TPE, MOBILE MONEY & FINTECH"],
    // Plateforme, sécurité & migration
    ["/admin", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/backoffice", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/cabinet-indisponible", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/settings", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/documentation", "PLATEFORME, SÉCURITÉ & MIGRATION"],
    ["/training", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/academy", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/academie", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/plan", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/securite", "PLATEFORME, SÉCURITÉ & MIGRATION"],
    ["/partenaires", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/tarifs", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/abonnement", "PLATEFORME, SÉCURITÉ & MIGRATION"], ["/comptabilite/migration", "PLATEFORME, SÉCURITÉ & MIGRATION"],
];

/** En-tête de section pour un chemin sans lien de menu correspondant. */
export function sectionParChemin(pathname: string, table: [string, string][] = SECTION_PAR_PREFIXE): string | null {
    return table
        .filter(([prefix]) => pathname === prefix || pathname.startsWith(prefix + "/"))
        .sort((a, b) => b[0].length - a[0].length)[0]?.[1] ?? null;
}

export function ordonnerMenu<T extends EntreeMenu>(entrees: T[], activeHref: string | null, filtre = "", pathname?: string): { visibles: T[]; enTeteActif: T | null } {
    const sections = entrees.reduce<T[][]>((acc, item) => {
        if (item.header !== undefined) acc.push([item]);
        else acc[acc.length - 1]?.push(item);
        return acc;
    }, []);
    // Section active : celle du lien actif, sinon celle déduite du chemin
    // (écrans hors menu), pour que chaque module remonte sa famille en tête.
    const enTeteDeduit = pathname ? sectionParChemin(pathname) : null;
    const sectionActive =
        (activeHref ? sections.find((sec) => sec.some((i) => i.href === activeHref)) : null)
        ?? (enTeteDeduit ? sections.find((sec) => sec[0].header === enTeteDeduit) : null)
        ?? null;
    const ordonnees = sectionActive ? [sectionActive, ...sections.filter((sec) => sec !== sectionActive)] : sections;
    const q = normaliserTexte(filtre.trim());
    const visibles = q
        ? ordonnees.reduce<T[]>((acc, sec) => {
            const [header, ...liens] = sec;
            const retenus = liens.filter((i) => normaliserTexte(i.label ?? "").includes(q));
            if (retenus.length) acc.push(header, ...retenus);
            return acc;
        }, [])
        : ordonnees.flat();
    return { visibles, enTeteActif: sectionActive?.[0] ?? null };
}

// ─────────────────────────────────────────────────────────────────────────────
// Sous-menu contextuel : les écrans du module en cours
// ─────────────────────────────────────────────────────────────────────────────
export type EntreeSousMenu = { label: string; href: string };

/**
 * Pages de chaque module, affichées sous l'entrée active de la barre
 * latérale quand on navigue dans ce module. Sur /etats-financiers/tft on
 * voit ainsi Synthèse, Import balance, Bilan, Résultat, TFT, Paramètres —
 * la barre ne se contentait jusqu'ici d'une seule entrée par module.
 * Clé = préfixe d'URL du module (le plus long l'emporte).
 */
export const SOUS_MENUS: Record<string, EntreeSousMenu[]> = {
    "/cockpit": [
        { label: "Cockpit 360", href: "/cockpit" },
    ],
    "/etats-financiers": [
        { label: "Import balance", href: "/etats-financiers/import" },
        { label: "Bilan", href: "/etats-financiers/bilan" }, { label: "Compte de résultat", href: "/etats-financiers/resultat" },
        { label: "Flux de trésorerie (TFT)", href: "/etats-financiers/tft" }, { label: "Paramètres", href: "/etats-financiers/config" },
    ],
    "/comptabilite": [
        { label: "Production & révision", href: "/comptabilite/production" },
        { label: "Clôture mensuelle", href: "/comptabilite/cloture-mensuelle" },
        { label: "Audit Cut-Off & Extournes", href: "/comptabilite/cut-off" },
        { label: "Révision", href: "/comptabilite/revision" },
        { label: "Révision Comptable IA", href: "/comptabilite/revision-ia" },
        { label: "Revue analytique", href: "/comptabilite/revue-analytique" },
        { label: "Revue des imputations", href: "/comptabilite/revue-imputations" },
        { label: "Comptabilité auxiliaire", href: "/comptabilite/auxiliaire" },
        { label: "Système Minimal (SMT)", href: "/comptabilite/smt" },
        { label: "Caisse & Billetage", href: "/comptabilite/caisse" },
        { label: "Rapprochement bancaire", href: "/comptabilite/rapprochement-bancaire" },
        { label: "Stocks & Inventaire", href: "/comptabilite/stocks" },
        { label: "Tableau de bord PME", href: "/comptabilite/tableau-bord-pme" },
        { label: "Liasse fiscale", href: "/comptabilite/liasse-fiscale" },
        { label: "Liasse du dossier (export)", href: "/comptabilite/export-liasse" },
        { label: "Bouclage Liasse SYSCOHADA", href: "/liasse/bouclage" },
        { label: "Mapping Balance ➔ Liasse", href: "/liasse/mapping" },
        { label: "Rapport de Gestion & AGOA", href: "/liasse/rapport-gestion" },
        { label: "Reporting", href: "/comptabilite/reporting" },
        { label: "Rapprochement Bancaire & Mobile IA", href: "/comptabilite/rapprochement-ia" },
        { label: "Migration SYSCOA → SYSCOHADA", href: "/comptabilite/syscoa-migration" },
        { label: "Retraitement Crédit-Bail", href: "/comptabilite/credit-bail" },
        { label: "Indemnités Fin Carrière (IFC)", href: "/comptabilite/indemnites-fin-carriere" },
        { label: "Copilote Vocal Terroir SMT", href: "/comptabilite/copilote-vocal" },
        { label: "Rapport santé", href: "/comptabilite/health-report" }, { label: "Scores santé", href: "/comptabilite/health-scores" },
    ],
    "/comptabilite/tpe-dashboard": [
        { label: "Abonnés TPE", href: "/comptabilite/tpe-dashboard" }, { label: "Usine de traitement", href: "/comptabilite/tpe-processing" },
        { label: "Saisie informel", href: "/comptabilite/informel" }, { label: "Hub WhatsApp", href: "/dashboard/whatsapp-bot" },
    ],
    "/comptabilite/tpe-processing": [
        { label: "Abonnés TPE", href: "/comptabilite/tpe-dashboard" }, { label: "Usine de traitement", href: "/comptabilite/tpe-processing" },
        { label: "Saisie informel", href: "/comptabilite/informel" }, { label: "Hub WhatsApp", href: "/dashboard/whatsapp-bot" },
    ],
    "/dashboard/whatsapp-bot": [
        { label: "Abonnés TPE", href: "/comptabilite/tpe-dashboard" }, { label: "Usine de traitement", href: "/comptabilite/tpe-processing" },
        { label: "Saisie informel", href: "/comptabilite/informel" }, { label: "Hub WhatsApp", href: "/dashboard/whatsapp-bot" },
    ],
    "/comptabilite/informel": [
        { label: "Abonnés TPE", href: "/comptabilite/tpe-dashboard" }, { label: "Usine de traitement", href: "/comptabilite/tpe-processing" },
        { label: "Saisie informel", href: "/comptabilite/informel" }, { label: "Hub WhatsApp", href: "/dashboard/whatsapp-bot" },
    ],
    "/clients": [
        { label: "Portefeuille", href: "/clients" }, { label: "Nouveau dossier", href: "/clients/new" }, { label: "Scoring", href: "/clients/scoring" },
    ],
    "/missions": [
        { label: "Missions", href: "/missions" }, { label: "Nouvelle mission", href: "/missions/new" }, { label: "Planning", href: "/missions/planning" },
        { label: "Avenants & changements", href: "/missions/changements" },
        { label: "Budget", href: "/missions/budget" }, { label: "Boni / mali", href: "/missions/boni-mali" }, { label: "Feuilles de temps", href: "/missions/timesheets" },
        { label: "Sizing & Budget Prédictif", href: "/missions/budget-sentinel" },
        { label: "Rentabilité des Missions", href: "/cabinet/rentabilite" },
    ],
    "/cabinet": [
        { label: "Rentabilité des Missions", href: "/cabinet/rentabilite" },
        { label: "Relances & Recouvrement", href: "/cabinet/relances" },
        { label: "Dashboard Associés", href: "/cabinet/partner" },
        { label: "KPIs Direction Cabinet", href: "/cabinet/kpi-direction" },
    ],
    "/liasse": [
        { label: "Bouclage Liasse SYSCOHADA", href: "/liasse/bouclage" },
        { label: "Validateur de Cohérence Liasse", href: "/liasse/validateur-coherence" },
        { label: "Mapping Balance ➔ Liasse", href: "/liasse/mapping" },
        { label: "Rapport de Gestion & AGOA", href: "/liasse/rapport-gestion" },
    ],
    "/payroll": [
        { label: "Bulletins de paie", href: "/payroll" },
        { label: "Anomalies Paie IA", href: "/payroll/anomaly-detection" },
        { label: "Cadrage Paie vs Comptabilité", href: "/payroll/cadrage" },
        { label: "Indemnités & Solde de Tout Compte", href: "/payroll/indemnites" },
        { label: "Déclarations sociales", href: "/declarations" },
    ],
    "/billing": [
        { label: "Factures", href: "/billing" }, { label: "Nouvelle facture", href: "/billing/new" }, { label: "Recouvrement des honoraires", href: "/billing/recouvrement" },
    ],
    "/reporting": [
        { label: "Rapport mensuel de pilotage", href: "/reporting/mensuel" },
        { label: "Plaquette Annuelle des Comptes", href: "/reporting/plaquette-annuelle" },
    ],
    "/lettres-mission": [
        { label: "Lettres de mission", href: "/lettres-mission" }, { label: "Nouvelle lettre", href: "/lettres-mission/new" }, { label: "Signature", href: "/signature/lettres-mission" },
    ],
    "/signature": [
        { label: "Lettres de mission", href: "/lettres-mission" }, { label: "Signature", href: "/signature/lettres-mission" },
    ],
    "/fiscalite": [
        { label: "Fiscalité", href: "/fiscalite" }, { label: "Obligations", href: "/fiscalite/obligations" },
        { label: "Optimisation", href: "/fiscalite/optimization" }, { label: "Dépôt de pièces", href: "/fiscalite/drop-zone" },
        { label: "Cadrage TVA", href: "/fiscalite/cadrage-tva" },
        { label: "Matrice des Risques Fiscaux", href: "/fiscalite/matrice-risques" },
        { label: "Défense Contrôle Fiscal", href: "/fiscalite/controle-defense" },
        { label: "Scanner Prédictif DGID", href: "/fiscalite/scanner-predictif" },
        { label: "Résultat Fiscal (IS)", href: "/fiscalite/resultat-fiscal" },
        { label: "Déficits reportables IS", href: "/fiscalite/deficits-reportables" },
        { label: "Scénarios Optimisation IS", href: "/fiscalite/optimisation-scenarios" },
        { label: "Conventions internationales", href: "/fiscalite/conventions" },
        { label: "Prix de Transfert & Management Fees", href: "/fiscalite/prix-transfert" },
        { label: "Local File Prix de Transfert", href: "/fiscalite/local-file-pt" },
        { label: "Comparateur Fiscal UEMOA", href: "/fiscalite/comparateur-regional" },
        { label: "Cadrage TVA UEMOA Multi-Pays", href: "/fiscalite/tva-uemoa" },
        { label: "Optimiseur Prorata TVA", href: "/fiscalite/prorata-tva" },
        { label: "Export FEC", href: "/fiscalite/fec" },
        { label: "Attestations BRS", href: "/fiscalite/attestation-brs" },
        { label: "Quittances OCR", href: "/fiscalite/quittance-ocr" },
        { label: "Simulateur Loi de Finances", href: "/fiscalite/loi-finances" },
        { label: "Déclarations", href: "/declarations" }, { label: "E-dépôt", href: "/declarations/e-depot" },
    ],
    "/declarations": [
        { label: "Déclarations", href: "/declarations" }, { label: "E-dépôt", href: "/declarations/e-depot" }, { label: "Fiscalité", href: "/fiscalite" },
    ],
    "/documents": [
        { label: "GED", href: "/documents" }, { label: "Génération", href: "/documents/generation" }, { label: "Scan OCR", href: "/scan" },
    ],
    "/scan": [
        { label: "GED", href: "/documents" }, { label: "Scan OCR", href: "/scan" },
    ],
    "/banking": [
        { label: "Banque & lettrage", href: "/banking" }, { label: "Import de flux", href: "/ingest/connectors" },
    ],
    "/regionalisation": [
        { label: "Cockpit de synchronisation", href: "/regionalisation" },
        { label: "Clôture guidée", href: "/comptabilite/cloture-annuelle" },
        { label: "Rapprochement bancaire", href: "/banking" },
        { label: "Prévision de trésorerie", href: "/analysis/cash-forecast" },
        { label: "Conformité", href: "/compliance" },
        { label: "Paiements PI-SPI", href: "/fintech/payments" },
    ],
    "/ingest": [
        { label: "Ingestion", href: "/ingest" }, { label: "Connecteurs", href: "/ingest/connectors" }, { label: "Banque & lettrage", href: "/banking" },
    ],
    "/audit": [
        { label: "Détection de fraude", href: "/audit/fraud-detection" }, { label: "Audit légal IA", href: "/audit-legal" }, { label: "Suite CAC", href: "/audit/cac-suite" },
        { label: "Dossier de travail", href: "/audit/dossier-travail" }, { label: "Missions d'audit", href: "/audit/missions" },
        { label: "Dossier CAC ISA 230", href: "/audit/dossier-complet" },
        { label: "Assistant IA Feuilles de Travail", href: "/audit/ai-reasoning" },
        { label: "Immobilisations", href: "/audit/fixed-assets" },
        { label: "Risques IA", href: "/audit/ia-risks" }, { label: "Kit de préparation", href: "/audit/prep-kit" },
        { label: "Confirmations externes (ISA 505)", href: "/audit/circularisation" },
        { label: "Contrôle des états et annexes", href: "/audit/controle-etats" },
        { label: "Rapports CAC (ISA 700)", href: "/audit/rapport-cac" },
        { label: "Conventions Réglementées (Art. 438)", href: "/audit/conventions-reglementees" },
        { label: "Audit Forensique Rémunérations Dirigeants", href: "/audit/remunerations-dirigeants" },
        { label: "Pièces liées aux écritures", href: "/audit/snip-to-source" },
        { label: "Audit Forensique JET ISA 240", href: "/audit/forensique-jet" },
        { label: "Tie-Out Anti-Altération", href: "/audit/tie-out" },
    ],
    "/compliance": [
        { label: "Hub conformité", href: "/compliance" }, { label: "Tableau de bord OHADA", href: "/conformite/dashboard" }, { label: "Règles réglementaires", href: "/conformite/regles" }, { label: "KYC / LCB-FT", href: "/compliance/kyc-screening" }, { label: "Dossiers KYC", href: "/compliance/kyc" },
        { label: "Vérification d'identité", href: "/compliance/id-verify" }, { label: "Score UEMOA", href: "/compliance/uemoa-score" },
        { label: "Criminalité financière", href: "/compliance/financial-crime" }, { label: "Contrôle fiscal", href: "/compliance/tax-audit" }, { label: "Douanes", href: "/compliance/customs" },
        { label: "Registre Bénéficiaires Effectifs (RBE)", href: "/compliance/rbe" },
        { label: "Carte des risques", href: "/compliance/governance/heatmap" },
    ],
    "/governance": [
        { label: "Gouvernance & AG", href: "/governance" }, { label: "Carte des risques", href: "/compliance/governance/heatmap" },
    ],
    "/expert-judiciaire": [
        { label: "Affaires judiciaires", href: "/expert-judiciaire" },
        { label: "Expertise auprès des Tribunaux", href: "/expert-judiciaire/tribunaux" },
        { label: "Prévention & Redressement AUPCAP", href: "/aupcap/prevention" },
    ],
    "/aupcap": [
        { label: "Prévention & Redressement AUPCAP", href: "/aupcap/prevention" },
    ],
    "/legal": [
        { label: "Rédacteur d'actes v2", href: "/legal/actes" },
        { label: "Contrôleur de Légalité OHADA", href: "/legal/controleur-legalite" },
        { label: "Reconstitution Capitaux Propres", href: "/legal/reconstitution-capitaux-propres" },
        { label: "Rédaction d'actes", href: "/legal/drafting" },
        { label: "Générateur AGOA", href: "/legal/ag-generator" },
        { label: "Recouvrement AUPSRVE", href: "/legal/recouvrement" },
    ],
    "/strategy": [
        { label: "Business plan", href: "/strategy/business-plan" }, { label: "Radar fiscal", href: "/strategy/radar" }, { label: "Zone franche", href: "/strategy/zone-franche" },
        { label: "Multi-devises", href: "/strategy/devises" }, { label: "Simulateur Risque de Change FX", href: "/strategy/risque-change" }, { label: "Modélisation Fonds d'Impact", href: "/strategy/fonds-impact" }, { label: "Simulateur", href: "/strategy/simulator" }, { label: "Miroir fiscal", href: "/strategy/fiscal-mirror" },
        { label: "Levée de fonds", href: "/strategy/fundraising" }, { label: "Patrimoine", href: "/strategy/wealth" },
    ],
    "/analysis": [
        { label: "Analyse financière", href: "/analysis/financial" }, { label: "Radar santé", href: "/analysis/financial/health-radar" },
        { label: "Stress test", href: "/analysis/financial/stress-simulator" }, { label: "Prévision de trésorerie", href: "/analysis/cash-forecast" },
        { label: "Trésorerie prédictive", href: "/analysis/cash-flow-predictive" }, { label: "Rentabilité", href: "/analysis/profitability" },
        { label: "Simulateur d'impôt", href: "/analysis/tax-simulator" }, { label: "Tiers", href: "/analysis/tiers" },
        { label: "Radar clients", href: "/analysis/clients/radar" }, { label: "Investigation", href: "/analysis/deep" },
        { label: "War room", href: "/analysis/deep/war-room" }, { label: "Credit insights", href: "/analysis/credit-insights" },
        { label: "Cockpit DuPont & Cash Waterfall", href: "/analysis/dupont-waterfall" },
        { label: "Prévision Cash 13 Semaines", href: "/analysis/cash-forecast-13s" },
    ],
    "/advisory": [
        { label: "Due Diligence M&A (QoE)", href: "/advisory/due-diligence" },
        { label: "Évaluation d'Entreprise", href: "/advisory/evaluation" },
        { label: "Rapport ESG/RSE IFRS S1/S2", href: "/advisory/esg" },
        { label: "Scoring ESG BRVM & Green Bonds", href: "/advisory/scoring-esg-brvm" },
    ],
    "/valorisation": [
        { label: "Valorisation", href: "/valorisation" },
        { label: "Évaluation d'Entreprise", href: "/advisory/evaluation" },
        { label: "Transmission", href: "/valorisation/transmission" },
    ],
    "/corporate": [
        { label: "Consolidation", href: "/corporate/consolidation" },
        { label: "Moteur AUDCIF & Goodwill", href: "/corporate/consolidation/audcif" },
        { label: "Fusions & Restructurations AUSCGIE", href: "/corporate/fusion" },
        { label: "Passerelle SYSCOHADA ⇄ IFRS", href: "/corporate/conversion-ifrs" },
        { label: "Entity hub", href: "/corporate/entity-hub" },
        { label: "Performance", href: "/corporate/performance" }, { label: "Audit & assurance", href: "/corporate/audit-assurance" }, { label: "Archives juridiques", href: "/corporate/legal-archive" },
    ],
    "/fintech": [
        { label: "Paiements", href: "/fintech/payments" }, { label: "Mobile Money", href: "/fintech/mobile-money" },
        { label: "Notation BCEAO & Dossier Crédit", href: "/fintech/credit-bceao" },
        { label: "Scoring PME Banque BCEAO", href: "/fintech/scoring-pme" },
        { label: "Gages & Warrants Agricoles", href: "/fintech/warrants" },
        { label: "Dossier crédit", href: "/fintech/credit" }, { label: "Scoring", href: "/fintech/scoring" }, { label: "Marketplace", href: "/fintech/marketplace" },
    ],
    "/mobile-money": [
        { label: "Mobile Money", href: "/mobile-money" }, { label: "Paiements", href: "/fintech/payments" },
    ],
    "/douanes": [
        { label: "Simulateur douanier", href: "/douanes/simulateur" },
        { label: "Moteur ZLECAf & RDO", href: "/douanes/zlecaf" },
        { label: "Douanes & conformité", href: "/compliance/customs" },
    ],
    "/accompagnement": [
        { label: "Hub Accompagnement", href: "/accompagnement" },
        { label: "Dossier Financement Bancaire", href: "/accompagnement/financement-bancaire" },
        { label: "Comparateur Multi-Financements", href: "/accompagnement/comparateur-financement" },
        { label: "Optimiseur de Remboursement", href: "/accompagnement/optimiseur-remboursement" },
        { label: "Conformateur Marchés Publics", href: "/accompagnement/marches-publics" },
        { label: "e-Facture UEMOA", href: "/accompagnement/efacture" },
        { label: "Paie Multi-Pays OHADA", href: "/accompagnement/paie-multipayes" },
        { label: "Cockpit Recouvrement", href: "/accompagnement/recouvrement" },
        { label: "Statut Entreprenant", href: "/accompagnement/entreprenant" },
    ],
    "/nexus": [
        { label: "Assistant", href: "/assistant" }, { label: "Chat", href: "/nexus/chat" },
        { label: "WhatsApp", href: "/nexus/whatsapp" }, { label: "Nexus fiscal", href: "/nexus-fiscal" }, { label: "Rédaction juridique", href: "/legal/drafting" },
    ],
    "/assistant": [
        { label: "Assistant", href: "/assistant" }, { label: "Co-counsel", href: "/assistant/cocounsel" },
    ],
    "/library": [
        { label: "Bibliothèque", href: "/library" }, { label: "OHADA cité", href: "/library/ohada-cite" }, { label: "Banque de clauses", href: "/library/clause-bank" },
    ],
    "/training": [
        { label: "Academy", href: "/training/academy" }, { label: "Catalogue", href: "/training/catalog" }, { label: "Cours", href: "/training/courses" },
        { label: "Quiz", href: "/training/quiz" }, { label: "Certificats", href: "/training/certificates" }, { label: "Parcours", href: "/training/roadmaps" },
        { label: "Formateurs", href: "/training/instructors" }, { label: "Communauté", href: "/training/community" },
    ],
    "/settings": [
        { label: "Paramètres", href: "/settings" }, { label: "Administration", href: "/settings/admin" }, { label: "Sécurité", href: "/settings/security" }, { label: "Double authentification", href: "/settings/double-authentification" }, { label: "Journal des connexions", href: "/settings/journal-connexions" },
        { label: "IA : niveau et crédits", href: "/settings/ai" }, { label: "Clés API", href: "/settings/api-keys" },
    ],
    "/documentation": [
        { label: "Documentation", href: "/documentation" }, { label: "Manuel", href: "/documentation/manuel" }, { label: "Manuel complet", href: "/documentation/full-manual" },
        { label: "Notes de version", href: "/documentation/release-notes" }, { label: "Brochure", href: "/documentation/brochure" }, { label: "Pack de bienvenue", href: "/documentation/welcome-pack" },
    ],
    "/dashboard": [
        { label: "Hub des modules", href: "/bi" }, { label: "Exécutif", href: "/dashboard/executive" }, { label: "Associé", href: "/dashboard/partner" },
        { label: "Brief du matin", href: "/dashboard/morning-brief" }, { label: "Confidentiel", href: "/dashboard/confidentiel" },
        { label: "Robot Relance WhatsApp", href: "/dashboard/relance-whatsapp" },
    ],
    "/management": [
        { label: "Pilotage cabinet", href: "/management/practice" }, { label: "Contrôle de gestion", href: "/management/controlling" }, { label: "Capacité", href: "/management/capacity-planning" },
    ],
    "/production": [
        { label: "Production comptable", href: "/comptabilite/production" }, { label: "Tableau de bord", href: "/production/dashboard" }, { label: "Planning", href: "/production/planning" }, { label: "Analytique", href: "/production/analytics" },
    ],
    "/collaboration": [
        { label: "Requêtes", href: "/collaboration/requests" }, { label: "Triage", href: "/collaboration/triage" }, { label: "Espaces de travail", href: "/collaboration/workspaces" },
    ],
    "/supervision": [
        { label: "Supervision", href: "/supervision" }, { label: "Chronologie", href: "/supervision/timeline" },
    ],
    "/onboarding": [
        { label: "Onboarding", href: "/onboarding" }, { label: "Onboarding digital", href: "/onboarding/digital" },
    ],
    "/agents": [
        { label: "Équipe d'agents", href: "/agents" },
        { label: "Pointage", href: "/agents/pointage" },
        { label: "Risques d'audit", href: "/agents/risques" },
        { label: "Agents personnalisés", href: "/agents/personnalises" },
        { label: "Tour de Contrôle IA", href: "/agents/orchestrateur" },
        { label: "Sentinel Clôture", href: "/agents/sentinel-cloture" },
        { label: "Fiscal Defender", href: "/agents/fiscal-defender" },
        { label: "WhatsApp Collector", href: "/agents/whatsapp-collector" },
        { label: "CFO Storytelling", href: "/agents/cfo-storytelling" },
    ],
};

/** Sous-menu du module contenant `pathname` (préfixe le plus long), sinon null. */
export function sousMenuPour(pathname: string): { module: string; entrees: EntreeSousMenu[] } | null {
    const prefixe = Object.keys(SOUS_MENUS)
        .filter((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))
        .sort((a, b) => b.length - a.length)[0];
    return prefixe ? { module: prefixe, entrees: SOUS_MENUS[prefixe] } : null;
}

/** Entrée du sous-menu correspondant à `pathname` (exacte, sinon préfixe le plus long). */
export function entreeSousMenuActive(entrees: EntreeSousMenu[], pathname: string): string | null {
    const exacte = entrees.find((e) => e.href === pathname);
    if (exacte) return exacte.href;
    // Par préfixe, sans la racine du module : sur /etats-financiers/print/bilan,
    // « Synthèse » (/etats-financiers) ne doit pas s'allumer.
    const racine = [...entrees].sort((a, b) => a.href.length - b.href.length)[0]?.href;
    return entrees
        .filter((e) => e.href !== racine && pathname.startsWith(e.href + "/"))
        .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
