import { publicCatalogue } from "@/lib/public-catalogue";
import { SOUS_MENUS } from "@/lib/menu-sections";

type Tool = { label: string; href: string };
const definitions: { slug: string; tools: Tool[] }[] = [
  { slug: "pilotage", tools: [
    { label: "Boîte de réception", href: "/inbox" }, { label: "Cockpit EMOA", href: "/regionalisation" },
    { label: "Agenda partagé", href: "/agenda" }, { label: "Supervision", href: "/supervision/timeline" },
    { label: "Qualité du cabinet", href: "/qualite-cabinet" }, { label: "Rapport mensuel", href: "/reporting/mensuel" },
  ] },
  { slug: "clients", tools: [
    { label: "Portefeuille clients", href: "/clients" }, { label: "Demandes clients", href: "/collaboration/requests" },
    { label: "Communications", href: "/communications" }, { label: "Onboarding", href: "/onboarding" },
  ] },
  { slug: "missions", tools: [
    { label: "Missions et tâches", href: "/missions" }, { label: "Temps et rentabilité", href: "/timesheets" },
    { label: "Lettres de mission", href: "/lettres-mission" }, { label: "Facturation et honoraires", href: "/billing" },
    { label: "Signature électronique", href: "/signature/lettres-mission" },
  ] },
  { slug: "agents", tools: [
    { label: "Équipe d’agents", href: "/agents/orchestrateur" }, { label: "Agent de clôture", href: "/agents/sentinel-cloture" },
    { label: "Assistant IA", href: "/assistant" }, { label: "Assistant vocal", href: "/nexus-go" },
  ] },
  { slug: "production", tools: [
    { label: "Production et révision", href: "/comptabilite/production" }, { label: "Journal comptable", href: "/comptabilite/journal" }, { label: "Banque et lettrage", href: "/banking" },
    { label: "Gestion documentaire", href: "/documents" }, { label: "Rapport santé", href: "/comptabilite/health-report" },
    { label: "Associations et ONG", href: "/ebnl" }, { label: "Secteur public", href: "/secteur-public" }, { label: "GIE, coopératives et formes", href: "/formes-juridiques" },
  ] },
  { slug: "cloture", tools: [
    { label: "Clôture mensuelle", href: "/comptabilite/cloture-mensuelle" }, { label: "Clôture annuelle", href: "/comptabilite/cloture-annuelle" },
    { label: "Liasse fiscale", href: "/comptabilite/liasse-fiscale" }, { label: "États financiers", href: "/etats-financiers" },
  ] },
  { slug: "fiscalite", tools: [
    { label: "Fiscalité et simulateur", href: "/fiscalite" }, { label: "Obligations fiscales", href: "/fiscalite/obligations" },
    { label: "Cadrage TVA", href: "/fiscalite/cadrage-tva" }, { label: "Résultat fiscal", href: "/fiscalite/resultat-fiscal" },
    { label: "Risques fiscaux", href: "/fiscalite/matrice-risques" }, { label: "Déclarations", href: "/declarations" },
    { label: "Facturation électronique", href: "/fiscalite/facturation-electronique" }, { label: "Paie et social", href: "/payroll" },
  ] },
  { slug: "audit", tools: [
    { label: "Audit", href: "/audit" }, { label: "Audit légal", href: "/audit-legal" },
    { label: "Conformité KYC", href: "/compliance/kyc-screening" }, { label: "Gouvernance", href: "/governance" },
  ] },
  { slug: "groupes", tools: [
    { label: "Consolidation", href: "/corporate/consolidation" }, { label: "Entités du groupe", href: "/corporate/entity-hub" },
  ] },
  { slug: "conseil", tools: [
    { label: "Business plan", href: "/strategy/business-plan" }, { label: "Benchmark sectoriel", href: "/cabinet/benchmark-sectoriel" },
    { label: "Valorisation et M&A", href: "/investment" }, { label: "Zone franche", href: "/strategy/zone-franche" },
  ] },
  { slug: "tpe", tools: [
    { label: "Espace TPE", href: "/comptabilite/tpe-dashboard" }, { label: "Traitement des pièces", href: "/comptabilite/tpe-processing" },
    { label: "Mobile Money", href: "/mobile-money" }, { label: "Paiements", href: "/fintech/payments" },
  ] },
  { slug: "plateforme", tools: [
    { label: "Migration comptable", href: "/comptabilite/syscoa-migration" }, { label: "API et intégrations", href: "/settings/api-keys" },
    { label: "Documentation", href: "/documentation" }, { label: "Plan de l’application", href: "/plan" },
  ] },
];

const fiscalTools = [
  ...SOUS_MENUS["/fiscalite"],
  { label: "Facturation électronique", href: "/fiscalite/facturation-electronique" },
  ...SOUS_MENUS["/payroll"],
  { label: "E-dépôt", href: "/declarations/e-depot" },
];

export const workspaces = definitions.map((definition, index) => ({
  ...definition,
  tools: definition.slug === "fiscalite"
    ? [...new Map(fiscalTools.map(tool => [tool.href, tool])).values()]
    : definition.tools,
  title: publicCatalogue[index].title,
  description: publicCatalogue[index].description,
}));

export function findWorkspace(slug: string | null | undefined) {
  return workspaces.find(workspace => workspace.slug === slug);
}

export function workspaceHref(href: string, slug: string) {
  return href + (href.includes("?") ? "&" : "?") + "espace=" + encodeURIComponent(slug);
}
