"use client";

import { Logo } from "@/components/marque/Logo";
import { ecrirePresentation, filtrerPresentation, lirePresentation } from "@/lib/presentation";
import { SelecteurLangue, useLangue } from "@/components/i18n/useLangue";
import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { findWorkspace, workspaceHref } from "@/lib/workspaces";
import {
    Users,
    Inbox,
    Briefcase,
    FileText,
    Settings,
    LogOut,
    Sparkles,
    ShieldAlert,
    MessageSquare,
    Calendar,
    LayoutGrid,
    Activity,
    Calculator,
    Receipt,
    Gavel,
    Globe,
    Rocket,
    Library,
    TrendingUp,
    ArrowRightLeft,
    FileSpreadsheet,
    CalendarDays,
    Building,
    RefreshCw,
    Zap,
    ShieldCheck,
    Clock,
    FilePieChart,
    UserCheck,
    Radar,
    BrainCircuit,
    Coins,
    Gauge,
    Network,
    Plus,
    ScanLine,
    Mic,
    PlusCircle,
    Smartphone,
    CreditCard,
    Landmark,
    Ship,
    Scale,
    FolderPlus,
    FileDigit,
    Bell,
    ClipboardCheck,
    Bot,
    ListChecks,
    FileSignature,
    FileInput,
    Layers,
    BarChart3,
    Wand2,
    Mail,
    PenLine,
    Banknote,
    BookOpen,
    BookOpenCheck,
    MailCheck,
    Link2,
    LineChart,
    UserCircle,
    GraduationCap,
    MonitorPlay,
    HeartHandshake,
    Building2,
    BellRing,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { hrefActif, libelleSection, ordonnerMenu, ordonnerSections, sousMenuPour, entreeSousMenuActive } from "@/lib/menu-sections";

import { useTheme } from "@/context/ThemeContext";
import { Moon, Sun, Menu, X, Search } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { basculerFavori, ecrireModeRole, lireFavoris, lireModeRole, sectionsDuRole } from "@/lib/menu-role";

type MenuItem = { header: string; icon?: never; label?: never; href?: never } | { icon: React.ComponentType<{ className?: string }>; label: string; href: string; header?: never };
type SearchResult = { id: string; type: "CLIENT" | "MISSION" | "FACTURE" | "DOCUMENT"; label: string; detail: string; href: string };

// Sélection dédoublonnée des écrans les plus utilisés (le plan complet est
// dans /plan). Chaque destination n'apparaît qu'une fois : les anciens
// doublons (/audit, /billing, /dashboard/whatsapp-bot, deux entrées « temps »)
// rendaient la barre illisible et faisaient hésiter sur le bon lien.
const menuItemsBruts: MenuItem[] = [
    { header: "PILOTAGE DU CABINET" },
    { icon: Bell, label: "Boîte de réception", href: "/inbox" },
    { icon: Smartphone, label: "Ma journée (mobile)", href: "/mobile" },
    { icon: Inbox, label: "Secrétariat", href: "/secretariat" },
    { icon: LayoutGrid, label: "Tableau des modules", href: "/bi" },
    { icon: Globe, label: "Vue régionale UEMOA", href: "/regionalisation" },
    { icon: Calendar, label: "Agenda partagé", href: "/agenda" },
    { icon: Activity, label: "Supervision en direct", href: "/supervision/timeline" },
    { icon: ClipboardCheck, label: "Qualité du cabinet", href: "/qualite-cabinet" },
    { icon: FilePieChart, label: "Rapport mensuel", href: "/reporting/mensuel" },
    { icon: Users, label: "Personnel et contrats", href: "/rh" },
    { icon: ClipboardCheck, label: "Entretiens et formations", href: "/rh/evaluations" },
    { icon: CalendarDays, label: "Congés et absences", href: "/rh/conges" },
    { icon: Banknote, label: "Rémunérations et émoluments", href: "/rh/remuneration" },
    { icon: Clock, label: "Coûts horaires réels", href: "/rh/couts" },
    { icon: Receipt, label: "Paie du cabinet", href: "/rh/paie" },
    { icon: Settings, label: "Paramètres RH", href: "/rh/parametres" },

    { header: "CLIENTS & RELATION" },
    { icon: Users, label: "Dossiers clients", href: "/clients" },
    { icon: MessageSquare, label: "Messagerie", href: "/messagerie" },
    { icon: ListChecks, label: "Demandes aux clients", href: "/demandes" },
    { icon: Mail, label: "Boîte mail de l'équipe", href: "/emails" },
    { icon: Users, label: "Portails clients", href: "/portal/tpe-client" },
    { icon: UserCheck, label: "Accueil des nouveaux clients", href: "/onboarding" },

    { header: "MISSIONS & HONORAIRES" },
    { icon: Briefcase, label: "Missions et tâches", href: "/missions" },
    { icon: Briefcase, label: "Rentabilité par dossier", href: "/missions/rentabilite-dossiers" },
    { icon: Clock, label: "Temps passés", href: "/timesheets" },
    { icon: Radar, label: "Opportunités de missions", href: "/cabinet/opportunites" },
    { icon: Gavel, label: "Appels d'offres", href: "/appels-offres" },
    { icon: FileSignature, label: "Propositions en ligne", href: "/commercial/propositions-en-ligne" },
    { icon: FileText, label: "Lettres de mission", href: "/lettres-mission" },
    { icon: PenLine, label: "Signature électronique", href: "/signatures" },
    { icon: Receipt, label: "Facturation et honoraires", href: "/billing" },
    { icon: Receipt, label: "Recouvrement des honoraires", href: "/billing/recouvrement" },
    { icon: Coins, label: "Encours et budgets", href: "/cabinet/encours" },

    { header: "AGENTS IA" },
    { icon: Bot, label: "Équipe d'agents IA", href: "/agents" },
    { icon: LineChart, label: "Agent analyste", href: "/agents/analyste" },
    { icon: CalendarDays, label: "Missions planifiées", href: "/agents/missions" },
    { icon: Zap, label: "Routines automatiques", href: "/agents/procedures" },
    { icon: Sparkles, label: "Collègue IA", href: "/collegue-ia" },
    { icon: Bot, label: "Agent de clôture mensuelle", href: "/comptabilite/agent-cloture" },
    { icon: FileInput, label: "Agent de pointage", href: "/agents/pointage" },
    { icon: ShieldAlert, label: "Agent risques d'audit", href: "/agents/risques" },
    { icon: Wand2, label: "Agents personnalisés", href: "/agents/personnalises" },
    { icon: Sparkles, label: "Assistant de l'expert", href: "/assistant" },
    { icon: Mic, label: "Assistant vocal", href: "/nexus-go" },
    { icon: BrainCircuit, label: "IA : niveau et crédits", href: "/settings/ai" },

    { header: "PRODUCTION COMPTABLE" },
    { icon: LayoutGrid, label: "Vue d'ensemble du dossier", href: "/cockpit" },
    { icon: RefreshCw, label: "Production et révision", href: "/comptabilite/production" },
    { icon: BookOpen, label: "Journal comptable", href: "/comptabilite/journal" },
    { icon: BookOpen, label: "Production des dossiers", href: "/comptabilite/journal/dossiers" },
    { icon: RefreshCw, label: "Écritures récurrentes", href: "/comptabilite/ecritures-recurrentes" },
    { icon: BookOpen, label: "Consolidation de dossiers", href: "/comptabilite/journal/consolidation" },
    { icon: LayoutGrid, label: "Multisociété (groupes)", href: "/comptabilite/journal/groupes" },
    { icon: BrainCircuit, label: "Revue des imputations", href: "/comptabilite/revue-imputations" },
    { icon: Sparkles, label: "Revue analytique IA", href: "/comptabilite/revue-analytique" },
    { icon: ArrowRightLeft, label: "Banque et lettrage", href: "/banking" },
    { icon: Banknote, label: "Relevés bancaires des dossiers", href: "/comptabilite/releves-bancaires" },
    { icon: HeartHandshake, label: "Associations et ONG (SYCEBNL)", href: "/ebnl" },
    { icon: Landmark, label: "Secteur public", href: "/secteur-public" },
    { icon: Building2, label: "GIE, coopératives et formes juridiques", href: "/formes-juridiques" },
    { icon: FolderPlus, label: "Documents", href: "/documents" },
    { icon: Gauge, label: "Rapport de santé du dossier", href: "/comptabilite/health-report" },

    { header: "CLÔTURE & ÉTATS FINANCIERS" },
    { icon: CalendarDays, label: "Clôture mensuelle", href: "/comptabilite/cloture-mensuelle" },
    { icon: RefreshCw, label: "Clôture en continu", href: "/comptabilite/cloture-continue" },
    { icon: ClipboardCheck, label: "Clôture annuelle", href: "/comptabilite/cloture-annuelle" },
    { icon: FileSpreadsheet, label: "Liasse fiscale", href: "/comptabilite/liasse-fiscale" },
    { icon: FilePieChart, label: "États financiers SYSCOHADA", href: "/etats-financiers" },

    { header: "FISCALITÉ, PAIE & SOCIAL" },
    { icon: CalendarDays, label: "Fiscalité et simulations", href: "/fiscalite" },
    { icon: BellRing, label: "Alertes loi de finances", href: "/fiscalite/alertes-loi-finances" },
    { icon: FileSpreadsheet, label: "Déclaration de TVA / IS", href: "/fiscalite/declaration-tva" },
    { icon: CalendarDays, label: "Calendrier fiscal du dossier", href: "/fiscalite/calendrier-dossier" },
    { icon: ShieldAlert, label: "Sentinelle fiscale", href: "/fiscalite/sentinelle" },
    { icon: BookOpenCheck, label: "Assistant fiscal sourcé", href: "/fiscalite/assistant-source" },
    { icon: FileInput, label: "Factures électroniques reçues", href: "/fiscalite/efacture-reception" },
    { icon: Radar, label: "Radar fiscal", href: "/strategy/radar" },
    { icon: Calculator, label: "Paie et social", href: "/payroll" },
    { icon: UserCircle, label: "Espace salarié", href: "/payroll/espace-salaries" },
    { icon: Library, label: "Bibliothèque OHADA", href: "/library" },

    { header: "AUDIT & COMMISSARIAT AUX COMPTES" },
    { icon: ShieldAlert, label: "Audit du fichier des écritures", href: "/audit" },
    { icon: ShieldCheck, label: "Commissariat aux comptes", href: "/cac" },
    { icon: ClipboardCheck, label: "Méthode d'audit", href: "/audit/methode" },
    { icon: ShieldCheck, label: "Dossiers annuels CAC", href: "/cac/dossiers" },
    { icon: ShieldCheck, label: "Gestion de la qualité", href: "/cac/qualite" },
    { icon: ShieldCheck, label: "Audit légal assisté", href: "/audit-legal" },
    { icon: Radar, label: "Score de risque des écritures", href: "/audit/score-risque" },
    { icon: MailCheck, label: "Confirmations externes", href: "/audit/circularisation" },
    { icon: Link2, label: "Pièces liées aux écritures", href: "/audit/snip-to-source" },
    { icon: ClipboardCheck, label: "Contrôle des états et annexes", href: "/audit/controle-etats" },
    { icon: ScanLine, label: "Inventaires physiques", href: "/inventaire" },
    { icon: UserCheck, label: "Connaissance client et LCB-FT", href: "/compliance/kyc-screening" },
    { icon: Gavel, label: "Gouvernance et assemblées", href: "/governance" },

    { header: "GRANDES ENTREPRISES & GROUPES" },
    { icon: Layers, label: "Consolidation SYSCOHADA", href: "/corporate/consolidation" },
    { icon: Layers, label: "Audit de groupe (ISA 600)", href: "/audit/groupe" },
    { icon: Network, label: "Comptabilité analytique", href: "/analytique" },
    { icon: Globe, label: "Multidevise", href: "/strategy/devises" },

    { header: "CONSEIL & STRATÉGIE" },
    { icon: BarChart3, label: "Benchmark sectoriel", href: "/cabinet/benchmark-sectoriel" },
    { icon: Rocket, label: "Études et business plans", href: "/conseil/projets" },
    { icon: LineChart, label: "Direction financière à temps partagé", href: "/conseil/daf" },
    { icon: ListChecks, label: "Diagnostic d'entreprise", href: "/conseil/diagnostic" },
    { icon: Landmark, label: "Dossiers de crédit", href: "/conseil/credits" },
    { icon: Landmark, label: "Accompagnement au financement", href: "/financement" },
    { icon: LineChart, label: "Prévisions à trois états", href: "/conseil/previsions" },
    { icon: Rocket, label: "Simulateur de business plan", href: "/strategy/business-plan" },
    { icon: TrendingUp, label: "Valorisation et cessions", href: "/investment" },
    { icon: Scale, label: "Simulateur zone franche", href: "/strategy/zone-franche" },

    { header: "TPE, MOBILE MONEY & FINTECH" },
    { icon: Users, label: "Abonnés TPE", href: "/comptabilite/tpe-dashboard" },
    { icon: Building, label: "Statut de l'entreprenant", href: "/accompagnement/entreprenant" },
    { icon: FileDigit, label: "Traitement des pièces TPE", href: "/comptabilite/tpe-processing" },
    { icon: MessageSquare, label: "Assistant WhatsApp", href: "/dashboard/whatsapp-bot" },
    { icon: Smartphone, label: "Mobile Money", href: "/mobile-money" },
    { icon: Smartphone, label: "Import des relevés Wave et Orange Money", href: "/mobile-money/import-releve" },
    { icon: MessageSquare, label: "Pièces à réclamer", href: "/comptabilite/pieces-a-reclamer" },
    { icon: MessageSquare, label: "Rappels aux clients", href: "/clients/rappels" },
    { icon: MessageSquare, label: "Tableau de bord mensuel des clients", href: "/clients/synthese-mensuelle" },
    { icon: CreditCard, label: "Paiements Wave et Orange Money", href: "/fintech/payments" },
    { icon: Landmark, label: "Dossier de crédit automobile", href: "/fintech/credit" },
    { icon: Coins, label: "Score de solvabilité", href: "/fintech/scoring" },
    { icon: Ship, label: "Simulateur douanier", href: "/douanes/simulateur" },

    { header: "PLATEFORME, SÉCURITÉ & MIGRATION" },
    { icon: RefreshCw, label: "Reprise depuis un autre logiciel", href: "/comptabilite/migration" },
    { icon: FileDigit, label: "API et intégrations", href: "/settings/api-keys" },
    { icon: LayoutGrid, label: "Back-office de la plateforme", href: "/backoffice" },
    { icon: GraduationCap, label: "Académie Cabinet 360", href: "/academie" },
    { icon: ShieldCheck, label: "Sécurité et confidentialité", href: "/securite" },
    { icon: Coins, label: "Tarifs", href: "/tarifs" },
    { icon: Users, label: "Programme partenaire", href: "/partenaires" },
    { icon: Network, label: "Plan de l'application", href: "/plan" },
];
// Cœur de métier en tête (tenue, clôture, fiscalité, audit), puis le cabinet, puis le reste.
const menuItems: MenuItem[] = ordonnerSections(menuItemsBruts);


// Menu court par métier : ce qu'un cabinet ouvre chaque jour. Tout le reste (les 393 écrans) reste à un clic dans
// « Tous les modules », et à deux secondes par la recherche (Ctrl+K).
const ESSENTIELS: { icon: React.ComponentType<{ className?: string }>; label: string; href: string }[] = [
    { icon: LayoutGrid, label: "Aujourd'hui", href: "/bi" },
    { icon: Users, label: "Dossiers clients", href: "/clients" },
    { icon: BookOpen, label: "Saisie et journal", href: "/comptabilite/journal" },
    { icon: ArrowRightLeft, label: "Banque", href: "/banking" },
    { icon: RefreshCw, label: "Production et révision", href: "/comptabilite/production" },
    { icon: ClipboardCheck, label: "Clôture", href: "/comptabilite/cloture-mensuelle" },
    { icon: FileSpreadsheet, label: "Fiscalité et TVA", href: "/fiscalite" },
    { icon: Calculator, label: "Paie", href: "/payroll" },
    { icon: Briefcase, label: "Missions", href: "/missions" },
    { icon: Receipt, label: "Honoraires", href: "/billing" },
    { icon: MessageSquare, label: "Messagerie", href: "/messagerie" },
    { icon: Calendar, label: "Agenda", href: "/agenda" },
];

export function Sidebar() {
    const pathname = usePathname();
    const { t } = useLangue();
    const searchParams = useSearchParams();
    const requestedWorkspace = searchParams.get("espace");
    const [rememberedWorkspace, setRememberedWorkspace] = useState<string | null>(null);
    const workspace = findWorkspace(requestedWorkspace || rememberedWorkspace);
    useEffect(() => {
        const selected = findWorkspace(requestedWorkspace);
        if (selected) {
            sessionStorage.setItem("cabinet360-workspace", selected.slug);
            setRememberedWorkspace(selected.slug);
            return;
        }
        const saved = findWorkspace(sessionStorage.getItem("cabinet360-workspace"));
        const belongs = saved?.tools.some(tool => pathname === tool.href || pathname.startsWith(tool.href + "/"));
        setRememberedWorkspace(belongs && saved ? saved.slug : null);
        if (!belongs) sessionStorage.removeItem("cabinet360-workspace");
    }, [pathname, requestedWorkspace]);
    const { theme, setTheme } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const [isFabOpen, setIsFabOpen] = useState(false);
    const [filter, setFilter] = useState("");
    const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const { data: session } = useSession();
    const [presentation, setPresentation] = useState(false);
    const [favoris, setFavoris] = useState<string[]>([]);
    const [modeRole, setModeRole] = useState(false);
    useEffect(() => { setFavoris(lireFavoris()); setModeRole(lireModeRole()); }, []);
    const role = (session?.user as { role?: string } | undefined)?.role;
    // Menu choisi par le cabinet : sections masquées pour tous et menu par rôle (Paramètres › Personnalisation).
    const [menuCabinet, setMenuCabinet] = useState<{ masquees: string[]; parRole: Record<string, string[]> } | null>(null);
    useEffect(() => { if (!session?.user) return; fetch("/api/cabinet/espace?menu=1").then(async (r) => { if (r.ok) setMenuCabinet(await r.json()); }).catch(() => undefined); }, [session?.user]);
    const sectionsRole = (role && role !== "ADMIN" && menuCabinet?.parRole?.[role]) || sectionsDuRole(role);
    useEffect(() => { const a = lirePresentation(); setPresentation(a); ecrirePresentation(a); }, []);

    // Close sidebar on navigation (mobile)
    useEffect(() => {
        setIsOpen(false);
        setIsFabOpen(false);
        setFilter("");
    }, [pathname]);

    useEffect(() => {
        const query = filter.trim();
        if (query.length < 2) { setSearchResults([]); setSearchLoading(false); return; }
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setSearchLoading(true);
            try {
                const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal: controller.signal });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error ?? "Recherche indisponible.");
                setSearchResults(data.results ?? []);
            } catch {
                if (!controller.signal.aborted) setSearchResults([]);
            } finally {
                if (!controller.signal.aborted) setSearchLoading(false);
            }
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [filter]);

    // L'entrée active est ramenée dans la zone visible de la barre (utile
    // quand la section active est longue ou que l'utilisateur arrive par URL).
    const navRef = useRef<HTMLElement>(null);
    useEffect(() => {
        const actif = navRef.current?.querySelector<HTMLElement>('a[aria-current="page"]');
        actif?.scrollIntoView({ block: "nearest" });
    }, [pathname]);

    // Entrée active (href le plus long qui préfixe l'URL) et menu ordonné :
    // la section de l'écran ouvert en tête, filtre tolérant aux accents.
    // Logique dans src/lib/menu-sections.ts, couverte par les tests.
    const itemsDuMenu = presentation ? filtrerPresentation(menuItems) : menuItems;
    const activeHref = hrefActif(itemsDuMenu, pathname);
    const { visibles: visibleItems, enTeteActif } = ordonnerMenu(itemsDuMenu, activeHref, filter, pathname);

    // Sous-menu contextuel : les écrans du module en cours, affichés sous
    // l'entrée active (ou sous l'en-tête de section si le module n'a pas
    // d'entrée dans le menu). Masqué pendant un filtre.
    const sousMenu = filter.trim() ? null : sousMenuPour(pathname);
    const sousActif = sousMenu ? entreeSousMenuActive(sousMenu.entrees, pathname) : null;
    const rendreSousMenu = () => sousMenu && (
        <div className="sidebar-submenu ml-4 pl-3 my-1 space-y-0.5" role="list" aria-label="Pages du module">
            {sousMenu.entrees.map((e) => (
                <Link key={e.href} href={e.href} role="listitem" aria-current={e.href === sousActif ? "page" : undefined}
                    className={cn("sidebar-sublink block px-3 py-1.5 rounded-md text-[11px] transition-colors", e.href === sousActif && "active")}>
                    {t(e.label)}
                </Link>
            ))}
        </div>
    );
    // Le sous-menu s'accroche au lien actif ; sans lien actif, juste après
    // l'en-tête de la section active.
    const ancreSousMenu: "lien" | "entete" | null = sousMenu ? (activeHref ? "lien" : enTeteActif ? "entete" : null) : null;

    const sectionsToutes = visibleItems.reduce<MenuItem[][]>((groups, item) => {
        if (item.header) groups.push([item]);
        else groups[groups.length - 1]?.push(item);
        return groups;
    }, []);
    // « Menu de mon rôle » : seules les sections utiles au rôle (jamais pendant une recherche, ni pour l'administrateur).
    const masquees = menuCabinet?.masquees ?? [];
    const sectionsCabinet = masquees.length && !filter.trim() ? sectionsToutes.filter(([h]) => !masquees.includes(h.header ?? "") || h === enTeteActif) : sectionsToutes;
    const sections = modeRole && sectionsRole && !filter.trim() ? sectionsCabinet.filter(([h]) => sectionsRole.includes(h.header ?? "") || h === enTeteActif) : sectionsCabinet;
    const entreesFavoris = favoris.map((h) => menuItems.find((m) => m.href === h)).filter((m): m is MenuItem => !!m);

    return (
        <>
            {/* Mobile Header / Toggle */}
            <div className="lg:hidden fixed top-0 left-0 right-0 h-16 glass-card border-b border-border/50 flex items-center justify-between px-4 sm:px-6 z-[60] pt-safe">
                <div className="flex items-center gap-3">
                    <Logo taille="sm" />
                </div>
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="p-2.5 rounded-xl bg-primary/10 text-primary active:scale-95 transition-transform"
                    aria-label="Menu"
                >
                    {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
            </div>

            {/* Mobile Overlay */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[55] lg:hidden animate-in fade-in duration-200"
                    onClick={() => setIsOpen(false)}
                />
            )}

            <aside className={cn(
                "fixed left-0 top-0 h-screen w-72 max-w-[85vw] sm:w-64 sidebar-container flex flex-col z-[58] transition-all duration-300 lg:translate-x-0 pb-safe",
                isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
            )}>
                {/* Logo Section */}
                <div className="p-4 sm:p-5 flex items-center gap-2.5 pt-safe border-b border-border/20">
                    <div className="min-w-0">
                        <Link href="/bi" className="block leading-tight"><Logo taille="sm" /></Link>
                        <span className="mt-1 block text-[11px] font-medium text-muted-foreground">Expertise comptable · OHADA</span>
                    </div>
                    {/* Close button inside sidebar for mobile */}
                    <button
                        onClick={() => setIsOpen(false)}
                        className="lg:hidden ml-auto p-1.5 text-muted-foreground hover:text-foreground rounded-lg"
                        aria-label="Fermer le menu"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Filtre rapide & Bouton Command Palette */}
                {!workspace && <div className="px-3 pt-3 pb-1 space-y-1.5">
                    {/* Dual-Context Toggle : Dossier Client vs Pilotage Cabinet */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                        <input
                            type="search"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            placeholder={t("Filtrer le menu…")}
                            aria-label="Filtrer les modules ou chercher des dossiers"
                            className="w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-muted/40 border border-border/60 text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-background outline-none transition-colors"
                        />
                        {filter.trim().length >= 2 && <div className="absolute left-0 right-0 top-full z-[80] mt-2 max-h-[55vh] overflow-y-auto rounded-xl border border-border bg-background shadow-2xl" role="listbox" aria-label="Résultats de recherche">
                            {searchLoading ? <p className="p-3 text-xs text-muted-foreground">Recherche…</p> : searchResults.length === 0 ? <p className="p-3 text-xs text-muted-foreground">Aucun dossier correspondant. Les modules restent filtrés ci-dessous.</p> : searchResults.map((result) => <Link key={`${result.type}-${result.id}`} href={result.href} role="option" onClick={() => { setFilter(""); setIsOpen(false); }} className="block border-b border-border/50 p-3 last:border-0 hover:bg-muted/60 focus:bg-muted/60 outline-none">
                                <span className="block text-[10px] font-black uppercase tracking-widest text-primary">{result.type === "CLIENT" ? "Client" : result.type === "MISSION" ? "Mission" : result.type === "FACTURE" ? "Facture" : "Document"}</span>
                                <span className="mt-0.5 block truncate text-xs font-semibold text-foreground">{result.label}</span>
                                <span className="mt-0.5 block truncate text-[10px] text-muted-foreground">{result.detail}</span>
                            </Link>)}
                        </div>}
                    </div>
                </div>}

                {/* Navigation */}
                <nav ref={navRef} className="flex-1 px-4 py-2 space-y-1.5 overflow-y-auto custom-scrollbar" aria-label="Navigation principale">
                    {workspace ? <>
                        <p className="px-3 pb-2 pt-4 text-xs font-bold uppercase tracking-wider text-primary">Espace métier</p>
                        <h2 className="px-3 pb-3 text-lg font-bold text-foreground">{workspace.title}</h2>
                        <Link href={"/espace/" + workspace.slug} className="sidebar-link font-bold"><LayoutGrid className="h-4 w-4" /> Présentation de l’espace</Link>
                        {workspace.tools.map(tool => <Link key={tool.href} href={workspaceHref(tool.href, workspace.slug)}
                            aria-current={pathname === tool.href ? "page" : undefined}
                            className={cn("sidebar-link", pathname === tool.href && "active")}>
                            <FileText className="h-4 w-4 shrink-0" /><span className="text-xs font-medium">{tool.label}</span>
                        </Link>)}
                        <Link href="/mes-espaces" className="sidebar-link mt-5 text-xs"><ArrowRightLeft className="h-4 w-4" /> Mes espaces métier</Link>
                    </> : <>
                    {visibleItems.length === 0 && (
                        <p className="px-4 py-6 text-xs text-muted-foreground text-center">Aucune entrée ne correspond à « {filter} ».</p>
                    )}
                    {!filter.trim() && <div className="mb-3 space-y-0.5" aria-label="Menu essentiel">
                        {ESSENTIELS.map((e) => { const Icon = e.icon; const actif = e.href === "/bi" ? pathname === "/bi" : pathname === e.href || pathname.startsWith(e.href + "/");
                            return <Link key={e.href} href={e.href} aria-current={actif ? "page" : undefined} className={cn("sidebar-link", actif && "active")}><Icon className="h-4 w-4 shrink-0" /><span>{t(e.label)}</span></Link>; })}
                    </div>}
                    {sectionsRole && <label className="mb-2 flex cursor-pointer items-center gap-2 px-3 text-xs text-muted-foreground"><input type="checkbox" className="accent-[#0b5e3c]" checked={modeRole} onChange={(e) => { setModeRole(e.target.checked); ecrireModeRole(e.target.checked); }} /> {t("Menu de mon rôle")}</label>}
                    {entreesFavoris.length > 0 && !filter.trim() && <div className="mb-2 rounded-xl" aria-label="Favoris">
                        <p className="px-3 py-1.5 text-xs font-bold text-muted-foreground">{t("Favoris")}</p>
                        {entreesFavoris.map((item) => { const Icon = item.icon!; return <Link key={item.href} href={item.href!} aria-current={item.href === activeHref ? "page" : undefined} className={cn("sidebar-link", item.href === activeHref && "active")}><Icon className="h-4 w-4 shrink-0" /><span className="text-[13px] font-medium">{t(item.label!)}</span></Link>; })}
                    </div>}
                    <details open={Boolean(filter.trim()) || (!ESSENTIELS.some((e) => e.href !== "/bi" && (pathname === e.href || pathname.startsWith(e.href + "/"))) && pathname !== "/bi")} className="group/tous border-t border-border/20 pt-2">
                    <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted/50">
                        {t("Tous les modules")}
                        <span aria-hidden="true" className="text-base leading-none transition-transform group-open/tous:rotate-90">›</span>
                    </summary>
                    <div className="space-y-0.5 pb-2">
                        <Link href="/univers" className={cn("sidebar-link", pathname.startsWith("/univers") && "active")}><Layers className="h-4 w-4 shrink-0" /><span>{t("Univers et modules")}</span></Link>
                        <Link href="/parcours" className={cn("sidebar-link", pathname === "/parcours" && "active")}><ListChecks className="h-4 w-4 shrink-0" /><span>{t("Parcours guidés")}</span></Link>
                        <Link href="/aide" className={cn("sidebar-link", pathname === "/aide" && "active")}><BookOpen className="h-4 w-4 shrink-0" /><span>{t("Comment faire… ?")}</span></Link>
                    </div>
                    {sections.map(([header, ...items]) => (
                        <details key={header.header} open={Boolean(filter.trim()) || header === enTeteActif} className="group rounded-xl">
                            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-3 py-2.5 text-xs font-bold text-muted-foreground hover:bg-muted/50 hover:text-foreground">
                                {t(libelleSection(header.header ?? ""))}
                                <span aria-hidden="true" className="text-base leading-none transition-transform group-open:rotate-90">›</span>
                            </summary>
                            <div className="space-y-1 pb-2 pl-2">
                                {ancreSousMenu === "entete" && header === enTeteActif && rendreSousMenu()}
                                {items.map((item) => {
                                    const Icon = item.icon!;
                                    const isActive = item.href === activeHref;
                                    return <div key={item.href}>
                                        <div className="group/fav relative">
                                        <Link href={item.href!} aria-current={isActive && !sousActif ? "page" : undefined}
                                            className={cn("sidebar-link pr-8", isActive && "active")}>
                                            <Icon className="h-4 w-4 shrink-0" />
                                            <span className="text-[13px] font-medium">{t(item.label!)}</span>
                                        </Link>
                                        <button type="button" onClick={() => setFavoris(basculerFavori(favoris, item.href!))} aria-label={favoris.includes(item.href!) ? `Retirer ${item.label} des favoris` : `Ajouter ${item.label} aux favoris`} aria-pressed={favoris.includes(item.href!)}
                                            className={cn("absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 text-xs", favoris.includes(item.href!) ? "text-amber-500" : "text-muted-foreground opacity-0 group-hover/fav:opacity-100 focus:opacity-100")}>★</button>
                                        </div>
                                        {ancreSousMenu === "lien" && isActive && rendreSousMenu()}
                                    </div>;
                                })}
                            </div>
                        </details>
                    ))}
                    </details>
                    </>}
                </nav>

                {/* Footer / Settings & Theme Swapper */}
                {/* Footer / Settings & Theme Swapper */}
                <div className="p-3 border-t border-border/10">
                    {/* Theme Switcher Compact */}
                    <div className="flex items-center justify-between px-1 py-1 bg-muted/30 rounded-lg mb-3">
                        <button
                            onClick={() => setTheme('dark')}
                            className={cn("p-1.5 rounded-md transition-all flex-1 flex justify-center", theme === 'dark' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            title="Mode Sombre"
                        >
                            <Moon className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => setTheme('light')}
                            className={cn("p-1.5 rounded-md transition-all flex-1 flex justify-center", theme === 'light' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            title="Mode Clair"
                        >
                            <Sun className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => setTheme('corporate')}
                            className={cn("p-1.5 rounded-md transition-all flex-1 flex justify-center", theme === 'corporate' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}
                            title="Mode Corporate"
                        >
                            <Building className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {/* Compact User Profile & Actions */}
                    <div className="flex items-center gap-2 px-1">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center shrink-0 shadow-sm border border-white/10">
                            <span className="font-bold text-[10px] text-white">
                                {session?.user?.name ? session.user.name.split(" ").map((n: string) => n[0]).join("").toUpperCase() : "ME"}
                            </span>
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-foreground truncate leading-tight">{session?.user?.name || "Expert Comptable"}</p>
                            <p className="text-[10px] text-muted-foreground truncate leading-tight opacity-80">{session?.user?.email || ""}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                onClick={() => { const a = !presentation; setPresentation(a); ecrirePresentation(a); }}
                                className={`p-1.5 rounded-lg transition-colors ${presentation ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-primary hover:bg-primary/10"}`}
                                title={presentation ? "Quitter le mode présentation" : "Mode présentation : menu de la démonstration, texte agrandi"}
                                aria-pressed={presentation}
                            >
                                <MonitorPlay className="w-4 h-4" />
                            </button>
                            <Link
                                href="/settings"
                                className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                title="Paramètres"
                            >
                                <Settings className="w-4 h-4" />
                            </Link>
                            <button
                                onClick={() => signOut({ callbackUrl: "/login" })}
                                className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                                title={t("Déconnexion")}
                            >
                                <LogOut className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                    <SelecteurLangue className="mt-2 px-1" />
                </div>
            </aside>

            {/* Mobile Roaming FAB (Floating Action Button) */}
            {/* Voile sous le menu ouvert : les raccourcis blancs se lisaient
                mal par-dessus les cartes KPI, et un appui hors menu le ferme. */}
            {!workspace && isFabOpen && (
                <div
                    className="lg:hidden fixed inset-0 z-[65] bg-[rgba(15,23,42,0.45)] backdrop-blur-[2px] animate-in fade-in duration-200"
                    aria-hidden="true"
                    onClick={() => setIsFabOpen(false)}
                />
            )}
            {!workspace && <div className={cn("lg:hidden fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-[70] flex-col items-end gap-3 pb-safe", isOpen ? "hidden" : "flex")}>
                {isFabOpen && (
                    <div className="flex flex-col items-end gap-3 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-300">
                        {/* Ces raccourcis étaient de simples <button> sans action :
                            un appui ne faisait rien. Ils mènent désormais aux écrans
                            correspondants et referment le menu. */}
                        <Link href="/scan" onClick={() => setIsFabOpen(false)} className="flex items-center gap-3 bg-white text-primary px-4 py-3 rounded-2xl font-bold text-xs shadow-2xl shadow-primary/40 border border-primary">
                            <ScanLine className="w-4 h-4" /> Scanner Facture
                        </Link>
                        {/* L'ancien overlay « Nexus-Go » jouait une transcription
                            scriptée avec des chiffres inventés ; /nexus-go utilise la
                            vraie reconnaissance vocale du navigateur. */}
                        <Link href="/nexus-go" onClick={() => setIsFabOpen(false)} className="flex items-center gap-3 bg-white text-primary px-4 py-3 rounded-2xl font-bold text-xs shadow-2xl shadow-primary/40 border border-primary">
                            <Mic className="w-4 h-4" /> Note Vocale IA
                        </Link>
                        <Link href="/missions/new" onClick={() => setIsFabOpen(false)} className="flex items-center gap-3 bg-white text-primary px-4 py-3 rounded-2xl font-bold text-xs shadow-2xl shadow-primary/40 border border-primary">
                            <PlusCircle className="w-4 h-4" /> Nouvelle Mission
                        </Link>
                        {/* Le bouton flottant Nexus est masqué sous lg (il doublait
                            celui-ci) : l'assistant s'ouvre d'ici, via un événement
                            écouté par NexusCopilot. */}
                        <button
                            type="button"
                            onClick={() => { setIsFabOpen(false); window.dispatchEvent(new CustomEvent("nexus:open")); }}
                            className="flex items-center gap-3 bg-primary text-white px-4 py-3 rounded-2xl font-bold text-xs shadow-2xl shadow-primary/40 border border-primary"
                        >
                            <Sparkles className="w-4 h-4" /> Assistant Nexus
                        </button>
                    </div>
                )}
                <button
                    onClick={() => setIsFabOpen(!isFabOpen)}
                    aria-label={isFabOpen ? "Fermer les actions rapides" : "Actions rapides"}
                    aria-expanded={isFabOpen}
                    className={cn(
                        "w-14 h-14 rounded-2xl flex items-center justify-center shadow-2xl transition-all active:scale-95",
                        isFabOpen 
                            ? "bg-slate-900 text-white rotate-45" 
                            : "bg-gradient-to-br from-primary to-violet-700 text-white shadow-primary/40 hover:shadow-primary/60"
                    )}
                >
                    <Plus className={cn("w-7 h-7 transition-transform", isFabOpen ? "rotate-0" : "rotate-0")} />
                </button>
            </div>}

        </>
    );
}

