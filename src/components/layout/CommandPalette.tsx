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
  QrCode,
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
  {
    label: "Sas Import Bancaire (MT940 / CBAO / SGBCI)",
    detail: "Normalisation multi-banques, anti-doublon & injection vers Auto-Imputation IA",
    href: "/banque/import-universel",
    categorie: "Banque & Ingestion",
    icon: Landmark,
  },
  {
    label: "Encaissement QR & Liens Wave / Orange Money",
    detail: "Génération de liens de règlement factures avec lettrage auto 582/411",
    href: "/fintech/encaissement-liens",
    categorie: "FinTech & Encaissements",
    icon: QrCode,
  },
  {
    label: "Validateur Bloquant DGI & Export XML EDI",
    detail: "Contrôles inter-états e-Tax Sénégal / e-Impôts CI & export liasse XML",
    href: "/fiscalite/validateur-edi",
    categorie: "Fiscalité & EDI",
    icon: ShieldAlert,
  },
  {
    label: "Copilot Clôture Collaborative 31/12",
    detail: "Suivi par cycle SYSCOHADA Expert ⇄ Client & relances pièces manquantes",
    href: "/comptabilite/cloture-collaborative",
    categorie: "Clôture & Révision",
    icon: Layers,
  },
  {
    label: "Auto-Imputation Prédictive & Lettrage IA",
    detail: "Moteur IA SYSCOHADA : ventilation 605/628/631/582 & génération FEC",
    href: "/comptabilite/auto-imputation",
    categorie: "IA & Automatisation",
    icon: Sparkles,
  },
  {
    label: "Rapport Dirigeant Executive Storytelling",
    detail: "BFR, Cash Runway, Seuil de Rentabilité, CAF & Graphiques dirigeants",
    href: "/cabinet/rapport-dirigeant",
    categorie: "Conseil & Pilotage",
    icon: Briefcase,
  },
  {
    label: "Prévisionnel de Trésorerie 13 Semaines",
    detail: "Cash Forecast glissant : TVA le 15, CNPS, Salaires & Stress-tests",
    href: "/tresorerie/previsionnel",
    categorie: "Trésorerie & Analyse",
    icon: TrendingUp,
  },
  {
    label: "Scanner Forensique Loi de Benford (ISA 240)",
    detail: "Détection fraudes, écritures de weekend & montants ronds anormaux",
    href: "/audit/scanner-benford",
    categorie: "Audit & CAC",
    icon: ShieldAlert,
  },
  {
    label: "Simulateur Dividendes & Retenue IRCM",
    detail: "Sénégal 10%, Côte d'Ivoire 15%, Cameroun 16.5% & PV d'AG Ordinaire",
    href: "/fiscalite/dividendes-ircm",
    categorie: "Fiscalité",
    icon: Calculator,
  },
  {
    label: "Paiements Groupés & Salaires Wave / OM",
    detail: "Bulk Payout salaires et fournisseurs direct depuis le compte 582",
    href: "/mobile-money/bulk-payout",
    categorie: "FinTech & Exécution",
    icon: Smartphone,
  },
  {
    label: "Rapprochement Mobile Money Compte 582",
    detail: "Wave, Orange Money, MTN MoMo : décompte frais 1% & OD de régularisation",
    href: "/mobile-money/rapprochement",
    categorie: "FinTech & Trésorerie",
    icon: Smartphone,
  },
  {
    label: "Connecteurs Factures & Demande 1-Clic",
    detail: "Aspiration Senelec, Sonatel, CIE, Total & relances WhatsApp dirigeants",
    href: "/comptabilite/connecteurs-factures",
    categorie: "Collecte & Ingestion",
    icon: Layers,
  },
  {
    label: "Benchmark Sectoriel UEMOA",
    detail: "Comparatif ratios sectoriels : Marge, DSO, Masse salariale, Endettement",
    href: "/cabinet/benchmark-sectoriel",
    categorie: "Conseil & Pilotage",
    icon: TrendingUp,
  },
  {
    label: "Smart Ingestion & Collecte WhatsApp",
    detail: "Collecte de pièces, OCR multi-reçus & écritures automatiques",
    href: "/pieces/smart-ingestion",
    categorie: "IA & Automatisation",
    icon: Sparkles,
  },
  {
    label: "Relances & Liens Paiement Mobile Money",
    detail: "Relances WhatsApp AUPSRVE & Liens directs Wave / Orange / MTN",
    href: "/recouvrement/relances-mobile-money",
    categorie: "Trésorerie & FinTech",
    icon: Smartphone,
  },
  {
    label: "Rapprochement Bancaire Zero-Touch & BRS",
    detail: "Matching 98% commissions Wave/Orange (6318) & Retenue BRS (4472)",
    href: "/banque/rapprochement-zero-touch",
    categorie: "Banque & Trésorerie",
    icon: Landmark,
  },
  {
    label: "Facturation Électronique DGI & QR Code",
    detail: "Norme e-MECeF Bénin, F-eDF Côte d'Ivoire & e-Facture Sénégal",
    href: "/fiscalite/facturation-electronique",
    categorie: "Fiscalité & E-Invoicing",
    icon: QrCode,
  },
  {
    label: "Rentabilité des Missions & Practice",
    detail: "Temps passés, taux horaire effectif, marges brutes & alertes dérives",
    href: "/cabinet/rentabilite-missions",
    categorie: "Cabinet & Pilotage",
    icon: Briefcase,
  },
  {
    label: "Assistant CFO & Stress-Test Trésorerie",
    detail: "Scénarios chocs impayés, devises USD & Cash Runway (Agicap-style)",
    href: "/tresorerie/cfo-stress-test",
    categorie: "Trésorerie & Analyse",
    icon: TrendingUp,
  },
  {
    label: "Calculateur Prorata TVA & Déductions",
    detail: "Directive UEMOA N° 02/98/CM - Arrondi supérieur",
    href: "/fiscalite/prorata-tva",
    categorie: "Fiscalité",
    icon: Calculator,
  },
  {
    label: "Retraitement Crédit-Bail (Leasing)",
    detail: "AUDCIF Art. 37-38 - Emprunt équivalent & Intérêts",
    href: "/comptabilite/credit-bail",
    categorie: "Comptabilité",
    icon: FileSpreadsheet,
  },
  {
    label: "Indemnités de Fin de Carrière (IFC)",
    detail: "Note 16 SYSCOHADA - Actuariat PUC & Retraite",
    href: "/comptabilite/indemnites-fin-carriere",
    categorie: "Social",
    icon: Users,
  },
  {
    label: "Reconstitution Capitaux Propres (Art. 664)",
    detail: "Procédure d'Alerte AUSCGIE & Coup d'accordéon",
    href: "/legal/reconstitution-capitaux-propres",
    categorie: "Juridique",
    icon: ShieldAlert,
  },
  {
    label: "Facturation & Honoraires Cabinet",
    detail: "Émission et suivi des règlements Mobile Money",
    href: "/billing",
    categorie: "Pilotage",
    icon: Briefcase,
  },
  {
    label: "Liasse Fiscale SYSCOHADA",
    detail: "Bilan, Compte de Résultat, TFT et Notes",
    href: "/comptabilite/liasse-fiscale",
    categorie: "Comptabilité",
    icon: Building,
  },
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
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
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
                Actions Fréquentes &amp; Nouveaux Modules OHADA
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
