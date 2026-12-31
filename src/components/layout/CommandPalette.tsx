"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Command,
  ArrowRight,
  FileSpreadsheet,
  Calculator,
  ShieldAlert,
  Building,
  Users,
  Briefcase,
  X,
  Sparkles,
  Layers,
  Smartphone,
  Landmark,
  TrendingUp,
} from "lucide-react";
import { TOUS_LES_ECRANS, type Ecran } from "@/lib/navigation/routes";
import { TOUS_ECRANS_UNIVERS, UNIVERS } from "@/lib/navigation/univers";
import { normaliserTexte } from "@/lib/menu-sections";

interface ActionRapide {
  label: string;
  detail: string;
  href: string;
  categorie: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ACTIONS_RAPIDES: ActionRapide[] = [
  { label: "Saisie et journal", detail: "Écritures, validation, lettrage, balance", href: "/comptabilite/journal", categorie: "Tenue comptable", icon: FileSpreadsheet },
  { label: "Importer un relevé bancaire", detail: "CSV, Excel, MT940, CAMT.053, PDF ou photo", href: "/comptabilite/releves-bancaires", categorie: "Banque", icon: Landmark },
  { label: "Rapprochement bancaire", detail: "Pointage du relevé avec le compte de banque", href: "/comptabilite/rapprochement-bancaire", categorie: "Banque", icon: Landmark },
  { label: "Pièces à réclamer", detail: "Opérations sans justificatif, relance du client", href: "/comptabilite/pieces-a-reclamer", categorie: "Tenue comptable", icon: Smartphone },
  { label: "Clôture mensuelle", detail: "Points détectés, contrôles avec preuve, verrou de période", href: "/comptabilite/cloture-mensuelle", categorie: "Clôture", icon: Layers },
  { label: "Déclaration de TVA", detail: "Préparation de la déclaration du mois", href: "/fiscalite/declaration-tva", categorie: "Fiscalité", icon: Calculator },
  { label: "Paie du mois", detail: "Bulletins et déclarations sociales", href: "/payroll", categorie: "Paie", icon: Users },
  { label: "Liasse SYSCOHADA", detail: "Bilan, compte de résultat, TFT et notes", href: "/comptabilite/liasse-fiscale", categorie: "Clôture", icon: Building },
  { label: "Export de la liasse", detail: "Format de l'administration et export structuré", href: "/comptabilite/export-liasse", categorie: "Clôture", icon: Building },
  { label: "Factures d'honoraires", detail: "Émission, paiement en ligne, suivi", href: "/billing", categorie: "Honoraires", icon: Briefcase },
  { label: "Recouvrement", detail: "Balance âgée, relances graduées, promesses de paiement", href: "/billing/recouvrement", categorie: "Honoraires", icon: Briefcase },
  { label: "Lettres de mission", detail: "Préparation et signature électronique", href: "/lettres-mission", categorie: "Clients", icon: Briefcase },
  { label: "Dossiers annuels CAC", detail: "Commissariat aux comptes, par mandat et exercice", href: "/cac/dossiers", categorie: "Audit", icon: ShieldAlert },
  { label: "Trésorerie sur 13 semaines", detail: "Prévision glissante à partir du dossier", href: "/analysis/cash-forecast-13s", categorie: "Conseil", icon: TrendingUp },
  { label: "Rentabilité du cabinet", detail: "Par dossier et par collaborateur", href: "/missions/rentabilite-dossiers", categorie: "Pilotage", icon: TrendingUp },
  { label: "Assistant fiscal sourcé", detail: "Réponses qui citent leurs textes", href: "/fiscalite/assistant-source", categorie: "Fiscalité", icon: Sparkles },
  { label: "Assistant de l'expert", detail: "Questions sur un dossier", href: "/assistant", categorie: "Assistants IA", icon: Sparkles },
];

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [filtreCategorie, setFiltreCategorie] = useState<string>("TOUS");
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Écrans classés par univers métier : libellés lisibles, description et univers cherchables.
  const tousLesEcrans = useMemo(() => {
    const titre = new Map(UNIVERS.map((u) => [u.id, u.titre]));
    return TOUS_ECRANS_UNIVERS.map((x): Ecran & { sectionNom: string; desc?: string } => ({ href: x.href, label: x.label, desc: x.desc, sectionNom: titre.get(x.univers) ?? "" }));
  }, []);

  // Filtres : les univers du cœur de métier puis les autres.
  const categoriesDisponibles = useMemo(() => ["TOUS", ...UNIVERS.filter((u) => u.famille !== "plateforme").map((u) => u.titre)], []);

  // Résultats filtrés
  const resultats = useMemo(() => {
    const q = normaliserTexte(query.trim());
    if (!q) {
      // Si aucune recherche, afficher les actions rapides
      return [];
    }

    return tousLesEcrans.filter((item) => {
      if (filtreCategorie !== "TOUS" && item.sectionNom !== filtreCategorie) {
        return false;
      }
      const labelNorm = normaliserTexte(item.label);
      const hrefNorm = normaliserTexte(item.href);
      const secNorm = normaliserTexte(item.sectionNom);
      const descNorm = normaliserTexte(item.desc ?? "");
      return labelNorm.includes(q) || hrefNorm.includes(q) || secNorm.includes(q) || descNorm.includes(q);
    });
  }, [query, filtreCategorie, tousLesEcrans]);

  const naviguerVers = (href: string) => {
    onClose();
    router.push(href);
  };

  // Focus automatique lors de l'ouverture
  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Gestion des touches clavier (Flèches, Entrée, Echap)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Déclencheur universel Ctrl+K ou Cmd+K
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (isOpen) onClose();
        else {
          window.dispatchEvent(new CustomEvent("open-command-palette"));
        }
        return;
      }

      if (!isOpen) return;

      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        const max = resultats.length > 0 ? resultats.length : ACTIONS_RAPIDES.length;
        setSelectedIndex((prev) => (prev + 1) % max);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const max = resultats.length > 0 ? resultats.length : ACTIONS_RAPIDES.length;
        setSelectedIndex((prev) => (prev - 1 + max) % max);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (resultats.length > 0 && resultats[selectedIndex]) {
          naviguerVers(resultats[selectedIndex].href);
        } else if (query.trim() === "" && ACTIONS_RAPIDES[selectedIndex]) {
          naviguerVers(ACTIONS_RAPIDES[selectedIndex].href);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, resultats, selectedIndex, query, onClose]);

  if (!isOpen) return null;

  return (
    <div data-palette-ouverte="" className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
      <div
        className="fixed inset-0 -z-10"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh] animate-in zoom-in-95 duration-150">
        {/* Champ de recherche en-tête */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800 bg-slate-950/50">
          <Search className="w-5 h-5 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={`Rechercher parmi les ${TOUS_LES_ECRANS.length} écrans, modules, clients, lois... (ou taper /)`}
            className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1 rounded text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-slate-800">
            <kbd className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-slate-800 text-slate-300 rounded border border-slate-700">
              ESC
            </kbd>
          </div>
        </div>

        {/* Pilules de catégories rapides */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-800/80 bg-slate-900/60 overflow-x-auto text-[11px] custom-scrollbar">
          <span className="text-slate-500 font-semibold uppercase text-[10px] mr-1 flex items-center gap-1">
            <Layers className="w-3 h-3 text-emerald-400" /> Filtre :
          </span>
          {categoriesDisponibles.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setFiltreCategorie(cat);
                setSelectedIndex(0);
              }}
              className={`px-2.5 py-1 rounded-md font-medium transition shrink-0 ${
                filtreCategorie === cat
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Corps de la liste */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {query.trim() === "" ? (
            <div>
              <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Écrans les plus utilisés
              </div>
              <div className="space-y-1">
                {ACTIONS_RAPIDES.map((action, idx) => {
                  const Icon = action.icon;
                  const isSelected = selectedIndex === idx;
                  return (
                    <button
                      key={action.href}
                      onClick={() => naviguerVers(action.href)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl text-left transition ${
                        isSelected
                          ? "bg-emerald-500/10 border border-emerald-500/30 text-white"
                          : "hover:bg-slate-800/60 text-slate-200 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{action.label}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {action.detail}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                          {action.categorie}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : resultats.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              Aucun écran ne correspond à &laquo; <strong className="text-white">{query}</strong> &raquo;.
            </div>
          ) : (
            <div>
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>{resultats.length} écran(s) trouvé(s)</span>
                <span className="text-[10px] text-slate-500 font-normal">
                  Utiliser ↑ ↓ pour naviguer, Entrée pour ouvrir
                </span>
              </div>
              <div className="space-y-1">
                {resultats.map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <button
                      key={item.href}
                      onClick={() => naviguerVers(item.href)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition ${
                        isSelected
                          ? "bg-emerald-500/10 border border-emerald-500/30 text-white"
                          : "hover:bg-slate-800/60 text-slate-300 border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Command className={`w-4 h-4 shrink-0 ${isSelected ? "text-emerald-400" : "text-slate-500"}`} />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-white block truncate">
                            {item.label}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 truncate block">
                            {item.href}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                          {item.sectionNom}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Pied de la Command Palette */}
        <div className="px-4 py-2.5 border-t border-slate-800/80 bg-slate-950/80 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 text-[10px] bg-slate-800 rounded border border-slate-700">↑↓</kbd> Naviguer
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 text-[10px] bg-slate-800 rounded border border-slate-700">↵</kbd> Ouvrir
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 text-[10px] bg-slate-800 rounded border border-slate-700">ESC</kbd> Fermer
            </span>
          </div>
          <span className="text-[10px] font-semibold text-emerald-400">
            {TOUS_LES_ECRANS.length} Écrans • SYSCOHADA &amp; OHADA 360
          </span>
        </div>
      </div>
    </div>
  );
}
