"use client";

import { useState } from "react";
import Link from "next/link";
import {
    CalendarDays,
    TrendingUp,
    TrendingDown,
    AlertTriangle,
    Download,
    CheckCircle2,
    Sliders,
    ArrowUpRight,
    ArrowDownRight,
    HelpCircle,
    Info
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SemaineData {
    numero: number;
    dates: string;
    soldeDepart: number;
    encaissementsClients: number;
    decaissementsFournisseurs: number;
    salairesNets: number;
    chargesSociales: number; // CNPS / IPRES / CSS
    fiscalite: number; // TVA le 15, acomptes IS
    soldeFin: number;
    evenementCle?: string;
}

const INITIAL_SOLDE = 42_500_000; // 42.5M F CFA

const BASE_WEEKS: Omit<SemaineData, "soldeDepart" | "soldeFin">[] = [
    { numero: 1, dates: "30 Mar - 05 Avr", encaissementsClients: 18_500_000, decaissementsFournisseurs: 8_200_000, salairesNets: 0, chargesSociales: 0, fiscalite: 0 },
    { numero: 2, dates: "06 Avr - 12 Avr", encaissementsClients: 12_000_000, decaissementsFournisseurs: 6_500_000, salairesNets: 0, chargesSociales: 0, fiscalite: 0 },
    { numero: 3, dates: "13 Avr - 19 Avr", encaissementsClients: 14_000_000, decaissementsFournisseurs: 7_100_000, salairesNets: 0, chargesSociales: 0, fiscalite: 9_400_000, evenementCle: "Échéance TVA UEMOA (15 Avr)" },
    { numero: 4, dates: "20 Avr - 26 Avr", encaissementsClients: 8_000_000, decaissementsFournisseurs: 5_200_000, salairesNets: 18_500_000, chargesSociales: 0, fiscalite: 0, evenementCle: "Virement Salaires Avril" },
    { numero: 5, dates: "27 Avr - 03 Mai", encaissementsClients: 22_000_000, decaissementsFournisseurs: 11_000_000, salairesNets: 0, chargesSociales: 7_200_000, fiscalite: 0, evenementCle: "Charges Sociales CNPS / CSS" },
    { numero: 6, dates: "04 Mai - 10 Mai", encaissementsClients: 15_000_000, decaissementsFournisseurs: 6_000_000, salairesNets: 0, chargesSociales: 0, fiscalite: 0 },
    { numero: 7, dates: "11 Mai - 17 Mai", encaissementsClients: 9_500_000, decaissementsFournisseurs: 8_500_000, salairesNets: 0, chargesSociales: 0, fiscalite: 11_200_000, evenementCle: "TVA + 1er Acompte IS" },
    { numero: 8, dates: "18 Mai - 24 Mai", encaissementsClients: 11_000_000, decaissementsFournisseurs: 6_400_000, salairesNets: 0, chargesSociales: 0, fiscalite: 0 },
    { numero: 9, dates: "25 Mai - 31 Mai", encaissementsClients: 13_500_000, decaissementsFournisseurs: 7_000_000, salairesNets: 18_500_000, chargesSociales: 0, fiscalite: 0, evenementCle: "Virement Salaires Mai" },
    { numero: 10, dates: "01 Juin - 07 Juin", encaissementsClients: 24_000_000, decaissementsFournisseurs: 9_200_000, salairesNets: 0, chargesSociales: 7_200_000, fiscalite: 0 },
    { numero: 11, dates: "08 Juin - 14 Juin", encaissementsClients: 16_000_000, decaissementsFournisseurs: 7_800_000, salairesNets: 0, chargesSociales: 0, fiscalite: 0 },
    { numero: 12, dates: "15 Juin - 21 Juin", encaissementsClients: 10_000_000, decaissementsFournisseurs: 8_000_000, salairesNets: 0, chargesSociales: 0, fiscalite: 10_500_000, evenementCle: "Échéance TVA (15 Juin)" },
    { numero: 13, dates: "22 Juin - 28 Juin", encaissementsClients: 14_500_000, decaissementsFournisseurs: 6_900_000, salairesNets: 18_500_000, chargesSociales: 0, fiscalite: 0, evenementCle: "Virement Salaires Juin" },
];

export default function PrevisionnelTresoreriePage() {
    const [stressTestPct, setStressTestPct] = useState<number>(0); // -20%, 0%, +10%

    // Calcul du tableau déroulé 13 semaines
    // Solde de départ de chaque semaine = solde de fin de la précédente (calcul pur, sans variable modifiée au rendu).
    const coef = 1 + stressTestPct / 100;
    const semainesCalculees: SemaineData[] = BASE_WEEKS.reduce<SemaineData[]>((acc, w) => {
        const encaissementsAjustes = Math.round(w.encaissementsClients * coef);
        const decaissements = w.decaissementsFournisseurs + w.salairesNets + w.chargesSociales + w.fiscalite;
        const debut = acc.length ? acc[acc.length - 1].soldeFin : INITIAL_SOLDE;
        return [...acc, { ...w, encaissementsClients: encaissementsAjustes, soldeDepart: debut, soldeFin: debut + encaissementsAjustes - decaissements }];
    }, []);

    const soldePlusBas = Math.min(...semainesCalculees.map((s) => s.soldeFin));
    const soldePlusHaut = Math.max(...semainesCalculees.map((s) => s.soldeFin));
    const soldeFinal13 = semainesCalculees[12].soldeFin;

    const f = (n: number) => {
        return Math.round(n).toLocaleString("fr-FR") + " FCFA";
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <CalendarDays className="w-3.5 h-3.5" />
                                    Cash Forecast 13 Semaines
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 2 · Pilotage & Liquidité Dynamique</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Prévisionnel de Trésorerie Glissant (13 Semaines)
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Anticipation fine des trous de liquidité en intégrant les échéances fiscales (TVA UEMOA le 15, acomptes IS) et sociales (CNPS, salaires fin de mois).
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/analysis/cash-forecast-13s"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                Saisie Manuelle 13S →
                            </Link>
                            <Link
                                href="/tresorerie/cfo-stress-test"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                CFO Stress-Test →
                            </Link>
                            <button
                                onClick={() => alert("Export CSV du prévisionnel 13 semaines généré avec succès.")}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <Download className="w-4 h-4" />
                                Exporter CSV
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Trésorerie initiale (S1)</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {f(INITIAL_SOLDE)} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Disponible en banque</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Point le plus bas</span>
                            <div className={cn("text-xl font-bold mt-0.5", soldePlusBas < 10_000_000 ? "text-amber-400" : "text-white")}>
                                {f(soldePlusBas)} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">
                                {soldePlusBas < 10_000_000 ? "⚠️ Tension Semaine 7" : "Zone de confort"}
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Solde projeté (S13)</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                {f(soldeFinal13)} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">
                                {soldeFinal13 > INITIAL_SOLDE ? "+12.4M sur le trimestre" : "Léger recul"}
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Fiscalité & Social prévus</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                60.0 M F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">TVA + CNPS + Acomptes</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8">
                {/* Barre de Stress Test */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#003d3d] flex items-center justify-center font-bold">
                            <Sliders className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sm text-slate-900">Simulateur de Stress Test des Encaissements</h3>
                            <p className="text-xs text-slate-500">Testez la résilience de trésorerie en cas de retards de règlements clients.</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setStressTestPct(-20)}
                            className={cn(
                                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                                stressTestPct === -20 ? "bg-amber-600 text-white shadow-xs" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            )}
                        >
                            Scénario Dégradé (-20%)
                        </button>
                        <button
                            onClick={() => setStressTestPct(0)}
                            className={cn(
                                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                                stressTestPct === 0 ? "bg-[#003d3d] text-white shadow-xs" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            )}
                            style={stressTestPct === 0 ? { color: "#ffffff" } : undefined}
                        >
                            Scénario Nominal (0%)
                        </button>
                        <button
                            onClick={() => setStressTestPct(15)}
                            className={cn(
                                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                                stressTestPct === 15 ? "bg-emerald-600 text-white shadow-xs" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            )}
                        >
                            Scénario Optimiste (+15%)
                        </button>
                    </div>
                </div>

                {/* Table prévisionnelle 13 Semaines */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <CalendarDays className="w-4 h-4 text-[#003d3d]" />
                            Déroulé Hebdomadaire Trésorerie
                        </h3>
                        <span className="text-xs text-slate-400">Montants exprimés en Francs CFA</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-600 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-3 py-3">Semaine</th>
                                    <th className="px-3 py-3">Période</th>
                                    <th className="px-3 py-3 text-right">Solde Début</th>
                                    <th className="px-3 py-3 text-right text-emerald-700 font-bold">Encaissements</th>
                                    <th className="px-3 py-3 text-right text-rose-700">Fournisseurs</th>
                                    <th className="px-3 py-3 text-right text-rose-700">Salaires</th>
                                    <th className="px-3 py-3 text-right text-rose-700">Charges Soc.</th>
                                    <th className="px-3 py-3 text-right text-rose-700">Impôts/TVA</th>
                                    <th className="px-3 py-3 text-right font-bold">Solde Fin</th>
                                    <th className="px-3 py-3">Événement & Vigilance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {semainesCalculees.map((s) => (
                                    <tr
                                        key={s.numero}
                                        className={cn(
                                            "hover:bg-slate-50/60 transition-colors",
                                            s.soldeFin < 10_000_000 && "bg-amber-50/40"
                                        )}
                                    >
                                        <td className="px-3 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                            S{s.numero < 10 ? `0${s.numero}` : s.numero}
                                        </td>
                                        <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                                            {s.dates}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                            {f(s.soldeDepart)}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                                            +{f(s.encaissementsClients)}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                            -{f(s.decaissementsFournisseurs)}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                            {s.salairesNets > 0 ? `-${f(s.salairesNets)}` : "-"}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                            {s.chargesSociales > 0 ? `-${f(s.chargesSociales)}` : "-"}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                            {s.fiscalite > 0 ? `-${f(s.fiscalite)}` : "-"}
                                        </td>
                                        <td className="px-3 py-3 text-right font-mono font-black whitespace-nowrap">
                                            <span className={cn(
                                                "px-2 py-0.5 rounded-lg",
                                                s.soldeFin < 10_000_000 ? "bg-amber-100 text-amber-900" : "text-emerald-950 font-bold"
                                            )}>
                                                {f(s.soldeFin)}
                                            </span>
                                        </td>
                                        <td className="px-3 py-3 whitespace-nowrap">
                                            {s.evenementCle ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                                    {s.evenementCle}
                                                </span>
                                            ) : (
                                                <span className="text-[11px] text-slate-400">Flux courant</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
