"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  ChevronDown,
  Plus,
  Bell,
  Building,
  Check,
  ChevronRight,
  ShieldCheck,
  FilePlus,
  UserPlus,
  Briefcase,
  FileSpreadsheet,
  Globe,
} from "lucide-react";
import { sectionParChemin } from "@/lib/menu-sections";

interface DossierClientDemo {
  id: string;
  nom: string;
  forme: string;
  pays: string;
  drapeau: string;
  devise: "XOF" | "XAF";
  regimeFiscal: string;
}

const DOSSIERS_CLIENTS_DEFAUT: DossierClientDemo[] = [
  {
    id: "CLI-001",
    nom: "AGRO-INDUSTRIE DU SUD SA",
    forme: "SA avec Conseil",
    pays: "Côte d'Ivoire",
    drapeau: "🇨🇮",
    devise: "XOF",
    regimeFiscal: "Régime Réel Normal",
  },
  {
    id: "CLI-002",
    nom: "SÉNÉGAL NÉGOCE & LOGISTIQUE",
    forme: "SARL",
    pays: "Sénégal",
    drapeau: "🇸🇳",
    devise: "XOF",
    regimeFiscal: "Régime Réel Simplifié",
  },
  {
    id: "CLI-003",
    nom: "CAMEROUN MINES & ÉNERGIE",
    forme: "SA avec DG",
    pays: "Cameroun",
    drapeau: "🇨🇲",
    devise: "XAF",
    regimeFiscal: "Grandes Entreprises (DGE)",
  },
  {
    id: "CLI-004",
    nom: "CABINET AUDIT & EXPERTISE 360",
    forme: "SELAS",
    pays: "UEMOA",
    drapeau: "🌍",
    devise: "XOF",
    regimeFiscal: "Comptabilité Interne Cabinet",
  },
];

interface TopNavbarProps {
  onOpenCommandPalette: () => void;
}

export function TopNavbar({ onOpenCommandPalette }: TopNavbarProps) {
  const pathname = usePathname();
  const [dossierActif, setDossierActif] = useState<DossierClientDemo>(DOSSIERS_CLIENTS_DEFAUT[0]);
  const [isDossierMenuOpen, setIsDossierMenuOpen] = useState(false);
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);

  // Fil d'Ariane dynamique déduit du chemin
  const sectionParente = sectionParChemin(pathname);
  const morceauxChemin = pathname.split("/").filter(Boolean);
  const pageTitre = morceauxChemin.length > 0 ? morceauxChemin[morceauxChemin.length - 1] : "";
  const pageTitreFormatte = pageTitre
    .replace(/-/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <header className="sticky top-0 z-40 h-14 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-4 transition-all print:hidden">
      {/* 1. Sélecteur de Dossier Client (Client Switcher) & Fil d'Ariane */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Dropdown Dossier Client */}
        <div className="relative">
          <button
            onClick={() => setIsDossierMenuOpen(!isDossierMenuOpen)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-left transition max-w-[220px] sm:max-w-[280px]"
          >
            <span className="text-base shrink-0">{dossierActif.drapeau}</span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate leading-tight">
                {dossierActif.nom}
              </div>
              <div className="text-[10px] text-slate-400 truncate leading-tight">
                {dossierActif.forme} • {dossierActif.devise}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {/* Menu déroulant des Dossiers */}
          {isDossierMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-50"
                onClick={() => setIsDossierMenuOpen(false)}
              />
              <div className="absolute left-0 top-full mt-1.5 w-72 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Changer de Dossier Client (360°)
                </div>
                <div className="space-y-1 mt-1">
                  {DOSSIERS_CLIENTS_DEFAUT.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => {
                        setDossierActif(d);
                        setIsDossierMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition ${
                        d.id === dossierActif.id
                          ? "bg-emerald-500/10 text-emerald-300 font-semibold border border-emerald-500/30"
                          : "hover:bg-slate-800 text-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-base">{d.drapeau}</span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-white">{d.nom}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {d.pays} • {d.devise} • {d.regimeFiscal}
                          </div>
                        </div>
                      </div>
                      {d.id === dossierActif.id && (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t border-slate-800">
                  <Link
                    href="/clients"
                    onClick={() => setIsDossierMenuOpen(false)}
                    className="block text-center text-xs font-semibold text-emerald-400 hover:text-emerald-300 py-1"
                  >
                    Gérer tous les dossiers clients →
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Fil d'Ariane (Breadcrumb) masqué sur petit écran */}
        <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400">
          <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          <span className="font-semibold text-slate-300 uppercase tracking-wider text-[10px]">
            {sectionParente}
          </span>
          {pageTitre && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span className="font-medium text-white truncate max-w-[180px]">
                {pageTitreFormatte}
              </span>
            </>
          )}
        </div>
      </div>

      {/* 2. Centre / Droite : Command Bar, Actions Rapides & Profil */}
      <div className="flex items-center gap-2.5">
        {/* Bouton de Recherche Universelle (Omnibar / Command Palette) */}
        <button
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs transition"
          title="Rechercher partout (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">Rechercher parmi les 319 écrans…</span>
          <span className="inline sm:hidden">Chercher…</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-slate-950 text-slate-400 rounded border border-slate-700">
            ⌘K
          </kbd>
        </button>

        {/* Bouton Quick Actions (+ Nouveau) */}
        <div className="relative">
          <button
            onClick={() => setIsQuickActionsOpen(!isQuickActionsOpen)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-md shadow-emerald-950 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nouveau</span>
            <ChevronDown className="w-3 h-3 text-emerald-200" />
          </button>

          {isQuickActionsOpen && (
            <>
              <div
                className="fixed inset-0 z-50"
                onClick={() => setIsQuickActionsOpen(false)}
              />
              <div className="absolute right-0 top-full mt-1.5 w-60 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Créations Rapides
                </div>
                <div className="space-y-1 mt-1 text-xs">
                  <Link
                    href="/billing/new"
                    onClick={() => setIsQuickActionsOpen(false)}
                    className="flex items-center gap-2.5 p-2 rounded-lg text-slate-200 hover:bg-slate-800 hover:text-white"
                  >
                    <FilePlus className="w-4 h-4 text-emerald-400" />
                    <span>Nouvelle Facture Honoraires</span>
                  </Link>
                  <Link
                    href="/clients/new"
                    onClick={() => setIsQuickActionsOpen(false)}
                    className="flex items-center gap-2.5 p-2 rounded-lg text-slate-200 hover:bg-slate-800 hover:text-white"
                  >
                    <UserPlus className="w-4 h-4 text-blue-400" />
                    <span>Nouveau Dossier Client</span>
                  </Link>
                  <Link
                    href="/missions"
                    onClick={() => setIsQuickActionsOpen(false)}
                    className="flex items-center gap-2.5 p-2 rounded-lg text-slate-200 hover:bg-slate-800 hover:text-white"
                  >
                    <Briefcase className="w-4 h-4 text-purple-400" />
                    <span>Nouvelle Mission d&apos;Audit</span>
                  </Link>
                  <Link
                    href="/etats-financiers/import"
                    onClick={() => setIsQuickActionsOpen(false)}
                    className="flex items-center gap-2.5 p-2 rounded-lg text-slate-200 hover:bg-slate-800 hover:text-white"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                    <span>Import Balance SYSCOHADA</span>
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Badge Normatif SYSCOHADA */}
        <div className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-semibold">
          <ShieldCheck className="w-3 h-3" />
          <span>OHADA 360</span>
        </div>
      </div>
    </header>
  );
}
