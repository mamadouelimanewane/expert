"use client";

import { useState } from "react";
import DonneesDemo from "@/components/layout/DonneesDemo";
import {
    BarChart3,
    TrendingUp,
    TrendingDown,
    Building2,
    SlidersHorizontal,
    Award,
    CheckCircle2,
    AlertCircle,
    Info,
    ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";

interface RatioBenchmark {
    indicateur: string;
    description: string;
    valeurClient: number;
    medianeSecteur: number;
    top25Secteur: number;
    unite: "%" | "jours";
    interpretation: string;
    statut: "EXCELLENT" | "MEDIAN" | "VIGILANCE";
}

const SECTEURS_DATA: Record<string, { nom: string; pays: string; ratios: RatioBenchmark[] }> = {
    "btp": {
        nom: "BTP & Génie Civil",
        pays: "UEMOA (Sénégal & Côte d'Ivoire)",
        ratios: [
            { indicateur: "Marge Brute d'Exploitation", description: "Marge dégagée sur les approvisionnements chantiers", valeurClient: 38.2, medianeSecteur: 32.5, top25Secteur: 41.0, unite: "%", interpretation: "Marge supérieure de 5.7 pts à la médiane régionale grâce à la négociation groupée du ciment.", statut: "EXCELLENT" },
            { indicateur: "Délai Règlement Clients (DSO)", description: "Délai moyen d'encaissement des décomptes et situations", valeurClient: 78, medianeSecteur: 65, top25Secteur: 45, unite: "jours", interpretation: "Délai supérieur de 13 jours à la norme. Impact négatif sur la trésorerie d'exploitation.", statut: "VIGILANCE" },
            { indicateur: "Poids de la Masse Salariale", description: "Rapport Charges de personnel / Chiffre d'affaires", valeurClient: 22.4, medianeSecteur: 26.0, top25Secteur: 20.5, unite: "%", interpretation: "Bonne maîtrise des effectifs permanents vs recours ciblé à la main-d'œuvre temporaire.", statut: "EXCELLENT" },
            { indicateur: "Endettement Net / Fonds Propres", description: "Ratio d'autonomie financière et de solvabilité", valeurClient: 68.0, medianeSecteur: 75.0, top25Secteur: 50.0, unite: "%", interpretation: "Niveau d'endettement modéré, capacité d'emprunt résiduelle préservée auprès des banques.", statut: "MEDIAN" },
            { indicateur: "Rentabilité Nette", description: "Résultat net après impôts rapporté au CA", valeurClient: 6.8, medianeSecteur: 4.5, top25Secteur: 8.2, unite: "%", interpretation: "Surperformance de +2.3 pts vs la moyenne du secteur BTP au Sénégal.", statut: "EXCELLENT" },
        ]
    },
    "negoce": {
        nom: "Commerce de Gros & Négoce",
        pays: "Zone Portuaire Dakar / Abidjan",
        ratios: [
            { indicateur: "Marge Commerciale", description: "Marge brute sur revente de marchandises", valeurClient: 18.5, medianeSecteur: 16.0, top25Secteur: 22.0, unite: "%", interpretation: "Marge conforme aux standards des importateurs de denrées de base.", statut: "MEDIAN" },
            { indicateur: "Rotation des Stocks", description: "Durée moyenne de stockage des marchandises", valeurClient: 42, medianeSecteur: 35, top25Secteur: 25, unite: "jours", interpretation: "Légère sur-immobilisation de stock sur les produits à faible rotation.", statut: "VIGILANCE" },
            { indicateur: "Délai Règlement Fournisseurs (DPO)", description: "Délai accordé par les fabricants internationaux", valeurClient: 60, medianeSecteur: 45, top25Secteur: 60, unite: "jours", interpretation: "Excellentes conditions de crédit documentaire obtenues des fournisseurs.", statut: "EXCELLENT" },
            { indicateur: "Rentabilité Nette", description: "Résultat net rapporté au CA", valeurClient: 3.4, medianeSecteur: 2.8, top25Secteur: 4.5, unite: "%", interpretation: "Rentabilité solide sur volumes d'importation élevés.", statut: "MEDIAN" },
        ]
    }
};

export default function BenchmarkSectorielPage() {
    const [secteurCle, setSecteurCle] = useState<string>("btp");
    const secteurActif = SECTEURS_DATA[secteurCle];

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            <DonneesDemo module="Benchmark sectoriel" precision="Les ratios de référence affichés sont indicatifs et ne proviennent pas d’une base statistique publiée." />
            {/* Header Pennylane Vert Sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <BarChart3 className="w-3.5 h-3.5" />
                                    Benchmark Régional
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 2 · Études Sectorielles UEMOA & CEMAC</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Benchmark & Ratios Sectoriels Régionaux
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Comparez les performances de votre client aux quartiles de référence de son secteur dans l'espace UEMOA (marge, DSO, masse salariale, rentabilité).
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-xs text-emerald-200 font-medium">Secteur :</span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setSecteurCle("btp")}
                                    className={cn(
                                        "px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                                        secteurCle === "btp" ? "bg-[#00f872] text-[#003d3d]" : "bg-white/10 hover:bg-white/15 text-white"
                                    )}
                                    style={secteurCle !== "btp" ? { color: "#ffffff" } : undefined}
                                >
                                    🏗️ BTP & Génie Civil
                                </button>
                                <button
                                    onClick={() => setSecteurCle("negoce")}
                                    className={cn(
                                        "px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
                                        secteurCle === "negoce" ? "bg-[#00f872] text-[#003d3d]" : "bg-white/10 hover:bg-white/15 text-white"
                                    )}
                                    style={secteurCle !== "negoce" ? { color: "#ffffff" } : undefined}
                                >
                                    📦 Négoce & Import
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8">
                <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs mb-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                        <div>
                            <span className="text-xs uppercase font-extrabold text-emerald-700 tracking-wider">Référentiel Sectoriel</span>
                            <h2 className="text-xl font-black text-slate-900 mt-0.5">{secteurActif.nom}</h2>
                            <p className="text-xs text-slate-500">Zone : {secteurActif.pays} · Échantillon de 140 PME comparées</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                                <span className="w-3 h-3 rounded-full bg-[#003d3d]" /> Votre client
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                                <span className="w-3 h-3 rounded-full bg-slate-300" /> Médiane UEMOA
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
                                <span className="w-3 h-3 rounded-full bg-[#00f872]" /> Top 25% Leaders
                            </div>
                        </div>
                    </div>

                    {/* Liste des ratios détaillés */}
                    <div className="divide-y divide-slate-100 mt-4">
                        {secteurActif.ratios.map((r, i) => (
                            <div key={i} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="max-w-md">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-slate-900 text-sm">{r.indicateur}</h3>
                                        {r.statut === "EXCELLENT" && (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                                Top Performer
                                            </span>
                                        )}
                                        {r.statut === "VIGILANCE" && (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                                À optimiser
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">{r.description}</p>
                                    <p className="text-xs text-slate-700 font-medium mt-1.5">{r.interpretation}</p>
                                </div>

                                <div className="flex items-center gap-6">
                                    {/* Comparatif visuel de chiffres */}
                                    <div className="text-center">
                                        <span className="text-[11px] text-slate-400 font-medium block">Votre Client</span>
                                        <span className="text-base font-extrabold text-[#003d3d]">
                                            {r.valeurClient} {r.unite}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="text-[11px] text-slate-400 font-medium block">Médiane Secteur</span>
                                        <span className="text-base font-bold text-slate-600">
                                            {r.medianeSecteur} {r.unite}
                                        </span>
                                    </div>
                                    <div className="text-center">
                                        <span className="text-[11px] text-slate-400 font-medium block">Top 25%</span>
                                        <span className="text-base font-bold text-emerald-600">
                                            {r.top25Secteur} {r.unite}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
