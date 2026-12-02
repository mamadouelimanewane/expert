"use client";

import { useState } from "react";
import {
    FileCheck2,
    ShieldCheck,
    AlertTriangle,
    XCircle,
    Download,
    CheckCircle2,
    Building2,
    Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
    validerLiassePourEDI,
    genererXmlEdiLiasse,
    type AgregationLiasseEDI,
    type PaysDGI
} from "@/lib/ohada/dgi-edi-validator";

const INITIAL_LIASSE: AgregationLiasseEDI = {
    pays: "SN",
    raisonSociale: "SAHEL CONSTRUCTION SA",
    identifiantFiscal: "004819201 2G3",
    exercice: 2025,
    totalActifNet: 842_500_000,
    totalPassifNet: 842_500_000,
    resultatNetBilan: 64_200_000,
    resultatNetCdR: 64_200_000,
    chiffreAffairesHT: 1_280_000_000,
    tvaCollectee: 230_400_000,
    tvaDeclareeAnnee: 230_400_000,
    tresorerieClotureBilan: 85_400_000,
    tresorerieClotureTFT: 85_400_000,
    immobilisationsBrutes: 410_000_000,
    amortissementsCumules: 138_000_000,
    capitalSocial: 100_000_000,
    capitauxPropres: 312_000_000,
};

export default function ValidateurEdiPage() {
    const [liasse, setLiasse] = useState<AgregationLiasseEDI>(INITIAL_LIASSE);
    const { controles, nbBloquants, nbAlertes, estEligibleDepot } = validerLiassePourEDI(liasse);

    const simulerAnomalie = () => {
        setLiasse((prev) => ({
            ...prev,
            totalPassifNet: prev.totalActifNet - 1_500_000,
            tvaDeclareeAnnee: prev.tvaCollectee - 420_000,
        }));
    };

    const reequilibrer = () => {
        setLiasse(INITIAL_LIASSE);
    };

    const telechargerXML = () => {
        const xml = genererXmlEdiLiasse(liasse);
        const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `LIASSE_EDI_${liasse.pays}_${liasse.exercice}_${liasse.raisonSociale.replace(/\s+/g, "_")}.xml`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const updateNum = (field: keyof AgregationLiasseEDI, val: string) => {
        setLiasse((prev) => ({ ...prev, [field]: Number(val) || 0 }));
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* Header Pennylane Vert Sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <FileCheck2 className="w-3.5 h-3.5" />
                                    Télé-Déclaration EDI DGI
                                </span>
                                <span className="text-xs text-emerald-200/80">e-Tax 🇸🇳 · e-Impôts 🇨🇮 · e-Services 🇧🇯 · DGI 🇨🇲</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Validateur Bloquant Pré-Dépôt DGI &amp; Export XML EDI
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Contrôlez automatiquement l&apos;ensemble des concordances inter-états (Bilan, CdR, TFT, TVA, Art. 664) avant export du fichier XML certifié pour les portails fiscaux.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={simulerAnomalie}
                                className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 transition"
                            >
                                Simuler erreur bloquante
                            </button>
                            <button
                                type="button"
                                onClick={reequilibrer}
                                className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                Rééquilibrer
                            </button>
                            <button
                                type="button"
                                onClick={telechargerXML}
                                disabled={!estEligibleDepot}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-md transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <Download className="w-4 h-4" />
                                Exporter XML EDI ({liasse.pays})
                            </button>
                        </div>
                    </div>

                    {/* KPI Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Statut Dépôt DGI</span>
                            <div className={cn("text-lg font-extrabold mt-0.5", estEligibleDepot ? "text-[#00f872]" : "text-rose-300")}>
                                {estEligibleDepot ? "✅ Prêt pour Dépôt EDI" : "⛔ Dépôt Bloqué"}
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Portail {liasse.pays}</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Erreurs bloquantes</span>
                            <div className={cn("text-xl font-bold mt-0.5", nbBloquants === 0 ? "text-white" : "text-rose-300")}>
                                {nbBloquants} bloquante(s)
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Sur 5 règles critiques</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Alertes de vigilance</span>
                            <div className={cn("text-xl font-bold mt-0.5", nbAlertes === 0 ? "text-white" : "text-amber-300")}>
                                {nbAlertes} alerte(s)
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">TVA &amp; Capitaux propres</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Total Bilan Net</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {(liasse.totalActifNet / 1_000_000).toFixed(1)} M FCFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Exercice {liasse.exercice}</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Paramètres Liasse */}
                <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                    <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
                        <Building2 className="w-4 h-4 text-[#003d3d]" />
                        Agrégats de la Liasse Fiscale
                    </h2>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Portail DGI</label>
                            <select
                                value={liasse.pays}
                                onChange={(e) => setLiasse((p) => ({ ...p, pays: e.target.value as PaysDGI }))}
                                className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl"
                            >
                                <option value="SN">🇸🇳 e-Tax Sénégal</option>
                                <option value="CI">🇨🇮 e-Impôts Côte d&apos;Ivoire</option>
                                <option value="BJ">🇧🇯 e-Services Bénin</option>
                                <option value="CM">🇨🇲 DGI Cameroun</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">NINEA / NCC / IFU</label>
                            <input
                                type="text"
                                value={liasse.identifiantFiscal}
                                onChange={(e) => setLiasse((p) => ({ ...p, identifiantFiscal: e.target.value }))}
                                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl"
                            />
                        </div>
                    </div>

                    {[
                        { key: "totalActifNet", label: "Total Actif Net (FCFA)" },
                        { key: "totalPassifNet", label: "Total Passif Net (FCFA)" },
                        { key: "resultatNetBilan", label: "Résultat Net au Bilan" },
                        { key: "resultatNetCdR", label: "Résultat Net au Compte de Résultat" },
                        { key: "tresorerieClotureBilan", label: "Trésorerie Clôture Bilan" },
                        { key: "tresorerieClotureTFT", label: "Trésorerie Clôture TFT" },
                        { key: "tvaCollectee", label: "TVA Collectée Comptabilisée" },
                        { key: "tvaDeclareeAnnee", label: "TVA Déclarée Cumulée (12 mois)" },
                    ].map((f) => (
                        <div key={f.key}>
                            <label className="text-[11px] font-semibold text-slate-500 block mb-1">{f.label}</label>
                            <input
                                type="number"
                                value={liasse[f.key as keyof AgregationLiasseEDI] as number}
                                onChange={(e) => updateNum(f.key as keyof AgregationLiasseEDI, e.target.value)}
                                className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl"
                            />
                        </div>
                    ))}
                </div>

                {/* Résultats des contrôles bloquants */}
                <div className="lg:col-span-8 space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-[#003d3d]" />
                                Matrice de Contrôles Inter-États ({controles.length} points)
                            </h2>
                            <span className={cn(
                                "px-3 py-1 rounded-full text-xs font-bold",
                                estEligibleDepot ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                            )}>
                                {estEligibleDepot ? "Conforme EDI" : "Correction requise"}
                            </span>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {controles.map((c) => (
                                <div key={c.code} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/70">
                                    <div className="flex items-start gap-3">
                                        <div className="mt-0.5 shrink-0">
                                            {c.statut === "VALIDE" && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                                            {c.statut === "BLOQUE" && <XCircle className="w-5 h-5 text-rose-600" />}
                                            {c.statut === "ALERTE" && <AlertTriangle className="w-5 h-5 text-amber-600" />}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-xs font-bold text-slate-500">{c.code}</span>
                                                <h3 className="font-bold text-sm text-slate-900">{c.titre}</h3>
                                            </div>
                                            <p className="text-xs text-slate-600 mt-0.5">{c.message}</p>
                                            <span className="text-[11px] text-slate-400 mt-1 block">{c.referenceNormative}</span>
                                        </div>
                                    </div>
                                    <span className={cn(
                                        "px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0",
                                        c.statut === "VALIDE" && "bg-emerald-50 text-emerald-700",
                                        c.statut === "BLOQUE" && "bg-rose-100 text-rose-800",
                                        c.statut === "ALERTE" && "bg-amber-100 text-amber-800"
                                    )}>
                                        {c.statut === "VALIDE" ? "OK" : c.statut === "BLOQUE" ? "BLOQUANT" : "VIGILANCE"}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
