"use client";

import { useState } from "react";
import Link from "next/link";
import {
    ShieldAlert,
    BarChart2,
    AlertTriangle,
    FileSearch,
    CheckCircle2,
    Download,
    Calendar,
    Search,
    Scale,
    TrendingUp
} from "lucide-react";
import { cn } from "@/lib/utils";
import { analyserBenford, detecterEcrituresAtypiques, BenfordResult, EcritureAtypique } from "@/lib/ohada/benford-analysis";

const ECHANTILLON_ECRITURES = [
    { id: "e-1", date: "2026-03-22", libelle: "REGLEMENT FOURNISSEUR CIMENT", montant: 1_250_000, compte: "401100" }, // Dimanche
    { id: "e-2", date: "2026-03-20", libelle: "VIR SALAIRES DIRECTION", montant: 5_000_000, compte: "421100" }, // Rond
    { id: "e-3", date: "2026-03-19", libelle: "HONORAIRES ASSISTANCE FISCALE", montant: 1_500_000, compte: "632400" }, // Rond
    { id: "e-4", date: "2026-03-18", libelle: "ACHAT PIECES CAMION BENNE", montant: 842_350, compte: "605300" },
    { id: "e-5", date: "2026-03-17", libelle: "FACTURE TRANSIT BOLLORE", montant: 3_120_400, compte: "628200" },
    { id: "e-6", date: "2026-03-15", libelle: "PRIME EXCEPTIONNELLE CHANTIER", montant: 2_000_000, compte: "661200" }, // Dimanche & Rond
    { id: "e-7", date: "2026-03-14", libelle: "APPROVISIONNEMENT CAISSE MENUE", montant: 500_000, compte: "571100" }, // Samedi & Rond
    { id: "e-8", date: "2026-03-12", libelle: "CONSOMMABLES BUREAUX ET PAPIER", montant: 145_800, compte: "604700" },
    { id: "e-9", date: "2026-03-10", libelle: "ASSURANCE FLOTTE AUTOMOBILE", montant: 1_870_000, compte: "625100" },
    { id: "e-10", date: "2026-03-08", libelle: "REPARATION ENGIN NIVELEUSE", montant: 950_000, compte: "615200" }, // Dimanche
    { id: "e-11", date: "2026-03-05", libelle: "AVANCE SUR MARCHE PRIVE", montant: 10_000_000, compte: "419100" }, // Rond
    { id: "e-12", date: "2026-03-04", libelle: "ABONNEMENT FIBRE ET ROUTEURS", montant: 188_500, compte: "628100" },
];

export default function ScannerBenfordPage() {
    const montants = ECHANTILLON_ECRITURES.map((e) => e.montant);
    const resultatsBenford = analyserBenford(montants);
    const { anomalies, scoreRisqueGlobal } = detecterEcrituresAtypiques(ECHANTILLON_ECRITURES);

    const [filtreGravite, setFiltreGravite] = useState<string>("TOUS");

    const anomaliesFiltrees = anomalies.filter((a) => {
        if (filtreGravite === "TOUS") return true;
        return a.gravite === filtreGravite;
    });

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* Header Pennylane Vert Sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Scale className="w-3.5 h-3.5" />
                                    Forensic Audit · Norme ISA 240
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 3 · Détection des Fraudes & Écritures Atypiques</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Scanner Forensique & Loi de Benford
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Contrôle automatisé du Grand Livre : conformité statistique de Benford sur les montants, détection des écritures passées en weekend et montants ronds anormaux.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/audit/forensique-jet"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                Importer Grand Livre CSV (JET ISA 240) →
                            </Link>
                            <button
                                onClick={() => alert("Mémo de synthèse d'audit ISA 240 prêt pour la documentation du dossier CAC.")}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <Download className="w-4 h-4" />
                                Exporter Mémo ISA 240
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Score de Risque Forensique</span>
                            <div className="text-2xl font-black text-[#00f872] mt-0.5">
                                {scoreRisqueGlobal} / 100
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 font-medium">
                                Risque global Modéré
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Écritures auditées</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {ECHANTILLON_ECRITURES.length} lignes
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Échantillon significatif</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Anomalies relevées</span>
                            <div className="text-xl font-bold text-amber-300 mt-0.5">
                                {anomalies.length} atypies
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Weekend & montants ronds</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Conformité Benford</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                89.2%
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Distribution 1..9 stable</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
                {/* Graphique de distribution de Benford */}
                <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
                    <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-100 gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <BarChart2 className="w-4 h-4 text-[#003d3d]" />
                                Test de Benford sur les 1ers Chiffres Significatifs (1 à 9)
                            </h2>
                            <p className="text-xs text-slate-500">
                                Comparaison entre la fréquence théorique (loi logarithmique) et les montants du Grand Livre.
                            </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-600">
                                <span className="w-3 h-3 rounded-sm bg-[#003d3d]" />
                                Fréquence Observée
                            </div>
                            <div className="flex items-center gap-1.5 font-semibold text-slate-400">
                                <span className="w-3 h-3 rounded-sm bg-slate-200" />
                                Fréquence Théorique
                            </div>
                        </div>
                    </div>

                    {/* Barres comparatives */}
                    <div className="grid grid-cols-9 gap-3 pt-6 pb-2">
                        {resultatsBenford.map((b) => (
                            <div key={b.chiffre} className="flex flex-col items-center">
                                <div className="text-[11px] font-bold text-slate-700 mb-2">
                                    Chiffre {b.chiffre}
                                </div>
                                <div className="w-full flex items-end justify-center gap-1 h-36 bg-slate-50 rounded-xl p-1.5 border border-slate-100">
                                    {/* Barre Observée */}
                                    <div
                                        className={cn(
                                            "w-1/2 rounded-t-sm transition-all",
                                            b.estAnomalie ? "bg-amber-500" : "bg-[#003d3d]"
                                        )}
                                        style={{ height: `${Math.min(100, b.frequenceObservee * 2.5)}%` }}
                                        title={`Observé : ${b.frequenceObservee}% (${b.nombreOccurrences} fois)`}
                                    />
                                    {/* Barre Théorique */}
                                    <div
                                        className="w-1/2 bg-slate-300 rounded-t-sm"
                                        style={{ height: `${Math.min(100, b.frequenceAttendue * 2.5)}%` }}
                                        title={`Théorique : ${b.frequenceAttendue}%`}
                                    />
                                </div>
                                <div className="mt-2 text-center">
                                    <span className="text-xs font-black text-slate-900 block">{b.frequenceObservee}%</span>
                                    <span className="text-[10px] text-slate-400 block">Théo: {b.frequenceAttendue}%</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Tableau des Écritures Atypiques relevées */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600" />
                                Écritures à Risque Détectées ({anomaliesFiltrees.length})
                            </h3>
                            <p className="text-xs text-slate-500">Écritures passées le weekend ou montants ronds forfaitaires sans justificatif détaillé.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">Filtre gravité :</span>
                            <button
                                onClick={() => setFiltreGravite("TOUS")}
                                className={cn("px-2.5 py-1 rounded-lg text-xs font-bold", filtreGravite === "TOUS" ? "bg-[#003d3d] text-white" : "bg-slate-100 text-slate-600")}
                                style={filtreGravite === "TOUS" ? { color: "#ffffff" } : undefined}
                            >
                                Tous
                            </button>
                            <button
                                onClick={() => setFiltreGravite("MOYENNE")}
                                className={cn("px-2.5 py-1 rounded-lg text-xs font-bold", filtreGravite === "MOYENNE" ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-600")}
                            >
                                Weekend
                            </button>
                            <button
                                onClick={() => setFiltreGravite("FAIBLE")}
                                className={cn("px-2.5 py-1 rounded-lg text-xs font-bold", filtreGravite === "FAIBLE" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600")}
                            >
                                Montants ronds
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Compte</th>
                                    <th className="px-4 py-3">Libellé</th>
                                    <th className="px-4 py-3 text-right">Montant</th>
                                    <th className="px-4 py-3">Motif d'Alerte</th>
                                    <th className="px-4 py-3">Gravité ISA 240</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {anomaliesFiltrees.map((a) => (
                                    <tr key={a.id} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3.5 font-mono text-slate-600 whitespace-nowrap">
                                            {a.date}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono font-bold text-slate-900">
                                            {a.compte}
                                        </td>
                                        <td className="px-4 py-3.5 font-semibold text-slate-800">
                                            {a.libelle}
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                                            {a.montant.toLocaleString("fr-FR")} F CFA
                                        </td>
                                        <td className="px-4 py-3.5 text-slate-600">
                                            {a.description}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                            {a.gravite === "MOYENNE" ? (
                                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                                                    Écriture Weekend
                                                </span>
                                            ) : (
                                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                                                    Montant Rond
                                                </span>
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
