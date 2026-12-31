"use client";

import { estPagePubliqueCompte } from "@/lib/pages-publiques";
import { useState, useEffect, Suspense } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TopNavbar } from "./TopNavbar";
import { BandeauExemple } from "./BandeauExemple";
import { BandeauPlateforme } from "./BandeauPlateforme";
import { BandeauDemonstration } from "./BandeauDemonstration";
import { FiligraneDemonstration, LienPiege } from "./Filigrane";
import dynamic from "next/dynamic";

// Chargés à part, après l'affichage de la page : la palette (⌘K) seulement à l'ouverture, l'assistant et le guide
// d'accueil en arrière-plan. La première page s'affiche plus vite, surtout sur réseau mobile.
const CommandPalette = dynamic(() => import("./CommandPalette").then((m) => m.CommandPalette), { ssr: false });
const OnboardingGuide = dynamic(() => import("@/components/onboarding/OnboardingGuide").then((m) => m.OnboardingGuide), { ssr: false });
const NexusCopilot = dynamic(() => import("@/components/nexus/NexusCopilot").then((m) => m.NexusCopilot), { ssr: false });
import { ParcoursGuide } from "@/components/univers/ParcoursGuide";

export function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

    // Écoute de l'événement global pour ouvrir la Command Palette
    useEffect(() => {
        const handleOpen = () => setIsCommandPaletteOpen(true);
        // Raccourci ⌘K / Ctrl+K tenu ici : la palette n'est chargée qu'à l'ouverture. Une fois ouverte, elle gère elle-même la touche pour se fermer.
        const raccourci = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K") && !document.querySelector("[data-palette-ouverte]")) { e.preventDefault(); setIsCommandPaletteOpen(true); }
        };
        window.addEventListener("open-command-palette", handleOpen);
        window.addEventListener("keydown", raccourci);
        return () => { window.removeEventListener("open-command-palette", handleOpen); window.removeEventListener("keydown", raccourci); };
    }, []);

    // Routes that should NOT have the sidebar (Marketing, Login, Landing, Client Portal, Hub)
    // /bi est l'accueil « Aujourd'hui » du cabinet : il garde le menu, comme tous les écrans de travail.
    const isPublicRoute = pathname === "/" || pathname === "/login" || pathname === "/deconnexion" || pathname === "/tarifs" || pathname === "/partenaires" || pathname === "/securite" || pathname === "/outils" || pathname === "/developpeurs" || pathname === "/decouvrir" || pathname === "/abonnement" || pathname === "/mes-espaces" || pathname === "/tableau-de-bord-essai" || pathname.startsWith("/espace/") || estPagePubliqueCompte(pathname) || pathname.startsWith("/externe/") || pathname.startsWith("/portal");

    // If we're on a public route, just render children
    if (isPublicRoute) {
        return <>{children}</>;
    }

    return (
        <>
            {/* Command Palette Universelle (Ctrl+K / Cmd+K) */}
            {isCommandPaletteOpen && (
                <CommandPalette
                    isOpen={isCommandPaletteOpen}
                    onClose={() => setIsCommandPaletteOpen(false)}
                />
            )}

            {/* Le Sidebar, l'assistant flottant et les marges de l'AppShell n'etaient
                jamais masques a l'impression : toute page utilisant window.print()
                (bilan, resultat, lettres de mission...) imprimait la barre laterale
                et le chrome de l'appli en plus du document. */}
            <div className="print:hidden">
                <OnboardingGuide />
            </div>
            <div className="flex min-h-dvh overflow-x-hidden relative print:block print:min-h-0">
                {/* GLOBAL ASSISTANT */}
                <div className="print:hidden">
                    <NexusCopilot />
                </div>
                <div className="print:hidden">
                    <Suspense fallback={null}><Sidebar /></Suspense>
                </div>
                <main id="contenu-app" className="lg:pl-64 flex-1 min-h-dvh flex flex-col relative pt-16 lg:pt-0 overflow-x-hidden print:pl-0 print:pt-0 print:min-h-0">
                    {/* Top Navigation Bar avec Sélecteur Client & Quick Actions */}
                    <TopNavbar onOpenCommandPalette={() => setIsCommandPaletteOpen(true)} />
                    <BandeauExemple />
                    <BandeauDemonstration />
                    <BandeauPlateforme />
                    <div className="flex-1 p-3 sm:p-5 lg:p-8 max-w-7xl w-full mx-auto space-y-4 sm:space-y-6 lg:space-y-8 animate-fade-in print:p-0 print:max-w-none print:space-y-0">
                        <ParcoursGuide />
                        {children}
                    </div>
                    <LienPiege />
                </main>
                <FiligraneDemonstration />
            </div>
        </>
    );
}
