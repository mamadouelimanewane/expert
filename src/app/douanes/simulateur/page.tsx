"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Ship,
  Anchor,
  Calculator,
  ShieldCheck,
  TrendingDown,
  Sparkles,
  Printer,
  Globe2,
  CheckCircle2,
  Layers,
  Percent,
} from "lucide-react";

const PRESETS = [
  {
    title: "Denrées & Céréales",
    desc: "Riz, blé, huiles alimentaires",
    caf: 15000000,
    category: 5,
    tag: "Cat 1 (5%)",
  },
  {
    title: "Équipements & Machines",
    desc: "Tracteurs, moteurs, outillage",
    caf: 45000000,
    category: 10,
    tag: "Cat 2 (10%)",
  },
  {
    title: "Biens de Consommation",
    desc: "Électroménager, textile, télécoms",
    caf: 25000000,
    category: 20,
    tag: "Cat 3 (20%)",
  },
  {
    title: "Santé & Pharmaceutique",
    desc: "Médicaments, intrants médicaux",
    caf: 20000000,
    category: 0,
    tag: "Cat 0 (0%)",
  },
  {
    title: "Véhicules & Spécifiques",
    desc: "Automobiles, matériels haut de gamme",
    caf: 35000000,
    category: 35,
    tag: "Cat 4 (35%)",
  },
];

const PORTS = [
  { id: "abidjan", name: "Port Autonome d'Abidjan (CI)", zone: "UEMOA" },
  { id: "dakar", name: "Port Autonome de Dakar (SN)", zone: "UEMOA" },
  { id: "lome", name: "Port Autonome de Lomé (TG)", zone: "UEMOA" },
  { id: "cotonou", name: "Port Autonome de Cotonou (BJ)", zone: "UEMOA" },
  { id: "douala", name: "Port Autonome de Douala (CM)", zone: "CEMAC" },
  { id: "kribi", name: "Port en Eau Profonde de Kribi (CM)", zone: "CEMAC" },
];

export default function SimulateurDouanePage() {
  const [cafString, setCafString] = useState("25000000");
  const [category, setCategory] = useState(10); // DD %
  const [selectedPort, setSelectedPort] = useState(PORTS[0].id);
  const [isZlecaf, setIsZlecaf] = useState(false);

  // Convert CAF to number safely
  const rawCaf = useMemo(() => {
    return parseInt(cafString.replace(/[^0-9]/g, ""), 10) || 0;
  }, [cafString]);

  // Formatter FCFA
  const formatFCFA = (val: number) => {
    return new Intl.NumberFormat("fr-FR").format(Math.round(val)) + " FCFA";
  };

  // Input formatter
  const handleCafChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numeric = e.target.value.replace(/[^0-9]/g, "");
    setCafString(numeric);
  };

  const addAmount = (delta: number) => {
    setCafString(String(rawCaf + delta));
  };

  // Constants TEC CEDEAO/CEMAC
  const RS_RATE = 0.01; // Redevance Statistique 1%
  const PCS_RATE = 0.008; // Prélèvement Communautaire 0.8%
  const TVA_RATE = 0.18; // TVA 18%

  // Calculs TEC Standard
  const droitsDouaneStandard = rawCaf * (category / 100);
  const droitsDouaneEffectifs = isZlecaf ? 0 : droitsDouaneStandard;

  const rs = rawCaf * RS_RATE;
  const pcs = rawCaf * PCS_RATE;

  // Assiette TVA = CAF + DD effectifs + RS + PCS
  const assietteTva = rawCaf + droitsDouaneEffectifs + rs + pcs;
  const tva = assietteTva * TVA_RATE;

  const totalTaxes = droitsDouaneEffectifs + rs + pcs + tva;
  const totalStandardSansZlecaf = droitsDouaneStandard + rs + pcs + (rawCaf + droitsDouaneStandard + rs + pcs) * TVA_RATE;
  const economieZlecaf = totalStandardSansZlecaf - totalTaxes;

  const tauxEffectif = rawCaf > 0 ? ((totalTaxes / rawCaf) * 100).toFixed(1) : "0.0";

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* En-tête style Pennylane */}
      <div
        className="p-6 sm:p-8 rounded-3xl text-white shadow-xl relative overflow-hidden"
        style={{
          background: "linear-gradient(135deg, #003d3d 0%, #004d40 100%)",
        }}
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#00f872]/20 text-[#00f872] border border-[#00f872]/30">
              <Globe2 className="w-3.5 h-3.5" />
              TEC CEDEAO / CEMAC & Accord ZLECAf
            </div>
            <h1 style={{ color: "#ffffff" }} className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight m-0">
              Simulateur Droits de Douane & Importations
            </h1>
            <p style={{ color: "#d1fae5" }} className="text-sm sm:text-base max-w-2xl font-medium leading-relaxed">
              Estimez précisément l'ensemble des droits de porte, redevances statistiques, prélèvements communautaires et TVA portuaire pour vos opérations de négoce international.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href={`/douanes/simulateur/print?caf=${rawCaf}&category=${isZlecaf ? 0 : category}`}
              target="_blank"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#00f872] text-[#003d3d] font-bold text-sm hover:bg-[#00f872]/90 transition-all shadow-lg shadow-[#00f872]/20 shrink-0"
            >
              <Printer className="w-4 h-4" />
              Imprimer le Rapport PDF
            </Link>
          </div>
        </div>

        {/* Halo décoratif */}
        <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-[#00f872]/10 blur-3xl pointer-events-none" />
      </div>

      {/* Préréglages rapides en 1 clic */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            Préréglages d'Opérations Fréquentes
          </p>
          <span className="text-xs text-slate-400">Cliquez pour pré-remplir</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setCafString(String(p.caf));
                setCategory(p.category);
              }}
              className={`p-3.5 rounded-2xl border text-left transition-all group ${
                category === p.category && rawCaf === p.caf
                  ? "bg-[#003d3d] text-white border-[#003d3d] shadow-md ring-2 ring-[#00f872]/40"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:shadow-sm"
              }`}
            >
              <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-1.5 ${
                category === p.category && rawCaf === p.caf
                  ? "bg-[#00f872] text-[#003d3d]"
                  : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
              }`}>
                {p.tag}
              </span>
              <p className="text-xs font-bold truncate leading-tight">{p.title}</p>
              <p className={`text-[10px] truncate mt-0.5 ${
                category === p.category && rawCaf === p.caf ? "text-emerald-200" : "text-slate-400"
              }`}>
                {new Intl.NumberFormat("fr-FR").format(p.caf)} FCFA
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Grille principale : Paramètres & Résultats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Colonne Paramètres (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Anchor className="w-5 h-5 text-emerald-600" />
              Paramètres de la Déclaration
            </h2>

            {/* Port de débarquement */}
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                Port de Débarquement
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PORTS.map((port) => (
                  <button
                    key={port.id}
                    type="button"
                    onClick={() => setSelectedPort(port.id)}
                    className={`p-3 rounded-2xl border text-left text-xs font-medium flex items-center justify-between transition-all ${
                      selectedPort === port.id
                        ? "border-[#003d3d] bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-bold"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <span>{port.name}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                      {port.zone}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Valeur CAF */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Valeur CAF (Coût, Assurance, Fret)
                </label>
                <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {formatFCFA(rawCaf)}
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={new Intl.NumberFormat("fr-FR").format(rawCaf)}
                  onChange={handleCafChange}
                  placeholder="Ex: 25 000 000"
                  className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3.5 text-lg font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-600 transition-all"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  FCFA
                </span>
              </div>
              {/* Boutons d'incrément rapide */}
              <div className="flex flex-wrap gap-2 mt-2.5">
                {[5000000, 10000000, 25000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => addAmount(amt)}
                    className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    +{amt / 1000000}M
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCafString("10000000")}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                >
                  Reset (10M)
                </button>
              </div>
            </div>

            {/* Catégorie tarifaire TEC */}
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-2 block">
                Catégorie Tarifaire TEC (Nomenclature SH)
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(Number(e.target.value))}
                disabled={isZlecaf}
                className={`w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-600 transition-all ${
                  isZlecaf ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                <option value={0}>Cat 0 : Biens Sociaux essentiels (DD 0%)</option>
                <option value={5}>Cat 1 : Biens de première nécessité (DD 5%)</option>
                <option value={10}>Cat 2 : Intrants bruts et biens d'équipement (DD 10%)</option>
                <option value={20}>Cat 3 : Biens finaux de consommation (DD 20%)</option>
                <option value={35}>Cat 4 : Biens spécifiques de développement économique (DD 35%)</option>
              </select>
            </div>

            {/* Commutateur ZLECAf */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200/80 dark:border-emerald-800/50 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Régime Préférentiel ZLECAf
                </p>
                <p className="text-xs text-emerald-800 dark:text-emerald-300">
                  Marchandise originaire d'Afrique avec certificat d'origine conforme (Droits de Douane = 0%).
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isZlecaf}
                onClick={() => setIsZlecaf(!isZlecaf)}
                className={`w-14 h-8 flex items-center rounded-full p-1 transition-colors shrink-0 ${
                  isZlecaf ? "bg-[#003d3d]" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <div
                  className={`bg-white w-6 h-6 rounded-full shadow-md transform transition-transform ${
                    isZlecaf ? "translate-x-6 bg-[#00f872]" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Colonne Résultats & Bilan Fiscal (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Calculator className="w-5 h-5 text-emerald-600" />
                Décompte Fiscal Douanier
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                <Percent className="w-3 h-3" />
                Taux {tauxEffectif}%
              </span>
            </div>

            {/* Total principal */}
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-center space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Total des Taxes à Acquitter
              </p>
              <p className="text-2xl sm:text-3xl font-black text-emerald-800 dark:text-emerald-300 font-mono">
                {formatFCFA(totalTaxes)}
              </p>
              <p className="text-[11px] text-slate-500">
                Pour une valeur CAF de {formatFCFA(rawCaf)}
              </p>
            </div>

            {/* Bannière économie ZLECAf si activée */}
            {isZlecaf && (
              <div className="p-4 rounded-2xl bg-[#003d3d] text-white flex items-center gap-3 animate-in fade-in zoom-in-95 duration-300">
                <div className="w-10 h-10 rounded-xl bg-[#00f872]/20 text-[#00f872] flex items-center justify-center shrink-0">
                  <TrendingDown className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-emerald-200 uppercase tracking-wider">
                    Économie Tarifaire ZLECAf
                  </p>
                  <p className="text-base font-extrabold text-[#00f872] font-mono">
                    +{formatFCFA(economieZlecaf)} économisés
                  </p>
                </div>
              </div>
            )}

            {/* Lignes détaillées du décompte */}
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span className="text-slate-600 dark:text-slate-400">Droits de Douane (DD)</span>
                </div>
                <span className="font-mono font-bold text-slate-800 dark:text-white">
                  {isZlecaf ? (
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      0 FCFA <span className="text-[10px] uppercase font-normal">(Exonéré)</span>
                    </span>
                  ) : (
                    `${formatFCFA(droitsDouaneEffectifs)} (${category}%)`
                  )}
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span className="text-slate-600 dark:text-slate-400">Redevance Statistique (RS 1%)</span>
                </div>
                <span className="font-mono font-bold text-slate-800 dark:text-white">
                  {formatFCFA(rs)}
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                  <span className="text-slate-600 dark:text-slate-400">Prélèvement Com. (PCS 0,8%)</span>
                </div>
                <span className="font-mono font-bold text-slate-800 dark:text-white">
                  {formatFCFA(pcs)}
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-slate-600 dark:text-slate-400">TVA Portuaire (18%)</span>
                </div>
                <span className="font-mono font-bold text-slate-800 dark:text-white">
                  {formatFCFA(tva)}
                </span>
              </div>
            </div>

            {/* Note d'assiette */}
            <p className="text-[11px] text-slate-400 dark:text-slate-500 italic leading-relaxed">
              * L'assiette TVA portuaire correspond à la valeur CAF majorée des Droits de Douane et des taxes connexes (RS et PCS).
            </p>

            <Link
              href={`/douanes/simulateur/print?caf=${rawCaf}&category=${isZlecaf ? 0 : category}`}
              target="_blank"
              className="w-full py-3.5 rounded-2xl bg-[#003d3d] hover:bg-[#004d40] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-md"
            >
              <Printer className="w-4 h-4 text-[#00f872]" />
              Éditer l'Attestation Douanière PDF
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
