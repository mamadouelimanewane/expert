"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  BarChart3,
  Smartphone,
  QrCode,
  Ship,
  Users,
  LayoutGrid,
  X,
  ChevronUp,
  Briefcase,
  TrendingUp,
  ShieldAlert,
  Coins,
  Landmark,
  FileCheck2,
  ClipboardCheck,
} from "lucide-react";

const DEMO_LINKS = [
  {
    href: "/bi",
    label: "Hub Modules",
    tag: "Accueil",
    icon: LayoutGrid,
    color: "#00f872",
  },
  {
    href: "/banque/import-universel",
    label: "Import Bancaire MT940",
    tag: "CBAO/SGBCI",
    icon: Landmark,
    color: "#38bdf8",
  },
  {
    href: "/comptabilite/auto-imputation",
    label: "Auto-Imputation IA",
    tag: "SYSCOHADA",
    icon: Sparkles,
    color: "#00f872",
  },
  {
    href: "/comptabilite/cloture-collaborative",
    label: "Clôture Collaborative",
    tag: "Cycle 31/12",
    icon: ClipboardCheck,
    color: "#34d399",
  },
  {
    href: "/fiscalite/validateur-edi",
    label: "Validateur EDI DGI",
    tag: "XML e-Tax",
    icon: FileCheck2,
    color: "#a855f7",
  },
  {
    href: "/fintech/encaissement-liens",
    label: "Liens QR Wave/OM",
    tag: "582 / 411",
    icon: QrCode,
    color: "#00f872",
  },
  {
    href: "/cabinet/rapport-dirigeant",
    label: "Rapport Dirigeant",
    tag: "Storytelling",
    icon: Briefcase,
    color: "#38bdf8",
  },
  {
    href: "/tresorerie/previsionnel",
    label: "Trésorerie 13S",
    tag: "Forecast",
    icon: TrendingUp,
    color: "#10b981",
  },
  {
    href: "/audit/scanner-benford",
    label: "Forensic Benford",
    tag: "ISA 240",
    icon: ShieldAlert,
    color: "#f59e0b",
  },
  {
    href: "/fiscalite/dividendes-ircm",
    label: "Dividendes IRCM",
    tag: "UEMOA",
    icon: Coins,
    color: "#ec4899",
  },
  {
    href: "/mobile-money/bulk-payout",
    label: "Paiements Payout",
    tag: "Bulk Wave/OM",
    icon: Smartphone,
    color: "#00f872",
  },
  {
    href: "/mobile-money/rapprochement",
    label: "Mobile Money 582",
    tag: "Wave / OM",
    icon: Smartphone,
    color: "#fbbf24",
  },
  {
    href: "/etats-financiers/bilan",
    label: "Bilan SYSCOHADA",
    tag: "ISRE 2400",
    icon: BarChart3,
    color: "#38bdf8",
  },
  {
    href: "/douanes/simulateur",
    label: "Douanes & ZLECAf",
    tag: "TEC CEDEAO",
    icon: Ship,
    color: "#34d399",
  },
  {
    href: "/clients",
    label: "20 Entreprises",
    tag: "Portefeuille",
    icon: Users,
    color: "#f472b6",
  },
];

export function QuickDemoDock() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // Ne pas afficher sur la landing page publique ou sur l'écran de login
  if (pathname === "/" || pathname === "/login" || pathname === "/decouvrir" || pathname === "/abonnement" || pathname === "/mes-espaces" || pathname === "/tableau-de-bord-essai" || pathname.startsWith("/espace/") || pathname.startsWith("/portal")) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 max-w-[calc(100vw-6rem)] print:hidden font-sans lg:left-auto lg:right-4 lg:max-w-none">
      {isOpen ? (
        <div className="bg-[#003d3d] border-2 border-[#00f872]/40 text-white rounded-3xl p-5 shadow-2xl max-w-sm w-[90vw] sm:w-80 space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00f872] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#00f872]" />
              </span>
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#00f872]">
                Accès Rapide Testeur
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1.5 max-h-[60vh] overflow-y-auto pr-1">
            {DEMO_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center justify-between p-2.5 rounded-2xl transition-all text-xs font-semibold ${
                    isActive
                      ? "bg-[#00f872] text-[#003d3d] font-bold shadow-md"
                      : "text-white/90 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`p-1.5 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? "bg-[#003d3d] text-[#00f872]" : "bg-white/10 text-white"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="truncate">{item.label}</span>
                  </div>
                  <span
                    className={`text-[9px] font-mono uppercase px-2 py-0.5 rounded-md shrink-0 ${
                      isActive
                        ? "bg-[#003d3d]/20 text-[#003d3d] font-bold"
                        : "bg-white/5 text-white/60"
                    }`}
                  >
                    {item.tag}
                  </span>
                </Link>
              );
            })}
          </div>

          <p className="text-[10px] text-white/50 text-center pt-1 border-t border-white/10">
            Cabinet 360 • Mode Démonstration Interactif
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#003d3d] hover:bg-[#004d40] text-white border-2 border-[#00f872] shadow-xl hover:shadow-2xl hover:scale-105 transition-all text-xs font-extrabold group"
        >
          <Sparkles className="w-4 h-4 text-[#00f872] group-hover:rotate-12 transition-transform" />
          <span>Accès Démo</span>
          <ChevronUp className="w-3.5 h-3.5 text-white/60" />
        </button>
      )}
    </div>
  );
}
