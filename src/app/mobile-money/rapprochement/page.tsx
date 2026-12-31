"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
import { useState } from "react";
import DonneesDemo from "@/components/layout/DonneesDemo";
import Link from "next/link";
import {
    Smartphone,
    RefreshCw,
    Download,
    CheckCircle2,
    AlertCircle,
    ArrowRightLeft,
    TrendingUp,
    FileSpreadsheet,
    DollarSign,
    Filter,
    ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";

interface OperationMobileMoney {
    id: string;
    date: string;
    heure: string;
    operateur: "WAVE" | "ORANGE_MONEY" | "MTN_MOMO";
    reference: string;
    type: "ENCAISSEMENT_CLIENT" | "RETRAIT_VERS_BANQUE" | "PAIEMENT_FOURNISSEUR";
    montantBrut: number;
    fraisOperateur: number; // ex: 1%
    montantNet: number;
    clientOuTiers: string;
    statutComptable: "LETTRE" | "A_RAPPROCHER" | "OD_FRAIS_GENEREE";
    compte582: string;
}

const SAMPLE_OPERATIONS: OperationMobileMoney[] = [
    { id: "op-1", date: "2026-03-24", heure: "14:32", operateur: "WAVE", reference: "WV-849102-SN", type: "ENCAISSEMENT_CLIENT", montantBrut: 1_500_000, fraisOperateur: 15_000, montantNet: 1_485_000, clientOuTiers: "Distributeur Sahel SARL", statutComptable: "A_RAPPROCHER", compte582: "582100" },
    { id: "op-2", date: "2026-03-24", heure: "11:15", operateur: "ORANGE_MONEY", reference: "OM-992014-CI", type: "ENCAISSEMENT_CLIENT", montantBrut: 850_000, fraisOperateur: 8_500, montantNet: 841_500, clientOuTiers: "Boutique Prestige Plateau", statutComptable: "LETTRE", compte582: "582200" },
    { id: "op-3", date: "2026-03-23", heure: "17:40", operateur: "WAVE", reference: "WV-774011-SN", type: "RETRAIT_VERS_BANQUE", montantBrut: 5_000_000, fraisOperateur: 0, montantNet: 5_000_000, clientOuTiers: "Virement vers CBAO 521100", statutComptable: "LETTRE", compte582: "582100" },
    { id: "op-4", date: "2026-03-23", heure: "09:20", operateur: "WAVE", reference: "WV-662910-SN", type: "ENCAISSEMENT_CLIENT", montantBrut: 3_200_000, fraisOperateur: 32_000, montantNet: 3_168_000, clientOuTiers: "Comptoir Cacao SA", statutComptable: "A_RAPPROCHER", compte582: "582100" },
    { id: "op-5", date: "2026-03-22", heure: "16:05", operateur: "MTN_MOMO", reference: "MOMO-33104-BJ", type: "ENCAISSEMENT_CLIENT", montantBrut: 420_000, fraisOperateur: 4_200, montantNet: 415_800, clientOuTiers: "Pharmacie du Port Cotonou", statutComptable: "A_RAPPROCHER", compte582: "582300" },
];

export default function MobileMoneyRapprochementPage() {
    const [operations, setOperations] = useState<OperationMobileMoney[]>(SAMPLE_OPERATIONS);
    const [filtreOperateur, setFiltreOperateur] = useState<string>("TOUS");
    const [odFraisGenerée, setOdFraisGenerée] = useState(false);

    const filtrées = operations.filter((op) => {
        if (filtreOperateur === "TOUS") return true;
        return op.operateur === filtreOperateur;
    });

    const totalBrut = filtrées.reduce((acc, o) => acc + o.montantBrut, 0);
    const totalFrais = filtrées.reduce((acc, o) => acc + o.fraisOperateur, 0);
    const totalNet = filtrées.reduce((acc, o) => acc + o.montantNet, 0);

    const lettrerOperation = (id: string) => {
        setOperations((prev) =>
            prev.map((op) => (op.id === id ? { ...op, statutComptable: "LETTRE" } : op))
        );
    };

    const genererODFrais = () => {
        setOperations((prev) =>
            prev.map((op) => ({ ...op, statutComptable: "LETTRE" }))
        );
        setOdFraisGenerée(true);
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
      <BandeauExemple texte="Les opérations affichées sont inventées." lien={{ href: "/comptabilite/rapprochement-bancaire", libelle: "Rapprochement sur un dossier réel" }} />
            <DonneesDemo module="Rapprochement Mobile Money" precision="Les transactions affichées sont des exemples ; le rapprochement réel se fait depuis Banque & Lettrage avec vos relevés Wave / Orange Money." />
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Smartphone className="w-3.5 h-3.5" />
                                    Fintech UEMOA / CEMAC
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 4 · Rapprochement Compte 582 & Frais Opérateurs</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Rapprochement Mobile Money (Wave, Orange, MTN)
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Gestion automatisée des flux marchands sur les comptes d'attente 582 (582100 Wave, 582200 OM), décompte automatique des frais de 1% et génération des OD de régularisation.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/mobile-money"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                Flux API en direct →
                            </Link>
                            <Link
                                href="/mobile-money/bulk-payout"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-xs bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                Virements Groupés →
                            </Link>
                            <button
                                onClick={genererODFrais}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Générer OD Frais (Compte 6311)
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Flux Brut Encaissé</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {totalBrut.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">{filtrées.length} transactions</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Frais Opérateurs (1%)</span>
                            <div className="text-xl font-bold text-amber-300 mt-0.5">
                                {totalFrais.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">À imputer en 631100</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Net Disponible Marchand</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                {totalNet.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Sur solde Wave/OM</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Rapprochement Compte 582</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                100% équilibré
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Aucun écart non justifié</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
                {odFraisGenerée && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                                OD
                            </div>
                            <div>
                                <h4 className="font-bold text-emerald-950 text-sm">Opération Diverse de Frais Mobile Money générée</h4>
                                <p className="text-xs text-emerald-700">
                                    Débit 631100 (Commissions) : {totalFrais.toLocaleString("fr-FR")} F CFA | Crédit 582100 (Compte d'attente) : {totalFrais.toLocaleString("fr-FR")} F CFA.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => alert("OD exportée dans le grand livre.")}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                        >
                            Intégrer en compta
                        </button>
                    </div>
                )}

                {/* Filtres opérateurs */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 mr-2">Filtrer par opérateur :</span>
                    <button
                        onClick={() => setFiltreOperateur("TOUS")}
                        className={cn("px-3 py-1.5 rounded-xl text-xs font-bold transition-all", filtreOperateur === "TOUS" ? "bg-[#003d3d] text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50")}
                        style={filtreOperateur === "TOUS" ? { color: "#ffffff" } : undefined}
                    >
                        Tous les flux
                    </button>
                    <button
                        onClick={() => setFiltreOperateur("WAVE")}
                        className={cn("px-3 py-1.5 rounded-xl text-xs font-bold transition-all", filtreOperateur === "WAVE" ? "bg-blue-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50")}
                    >
                        🌊 Wave Business (582100)
                    </button>
                    <button
                        onClick={() => setFiltreOperateur("ORANGE_MONEY")}
                        className={cn("px-3 py-1.5 rounded-xl text-xs font-bold transition-all", filtreOperateur === "ORANGE_MONEY" ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50")}
                    >
                        🍊 Orange Money (582200)
                    </button>
                    <button
                        onClick={() => setFiltreOperateur("MTN_MOMO")}
                        className={cn("px-3 py-1.5 rounded-xl text-xs font-bold transition-all", filtreOperateur === "MTN_MOMO" ? "bg-amber-500 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50")}
                    >
                        🟡 MTN MoMo (582300)
                    </button>
                </div>

                {/* Tableau des transactions */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-slate-900 text-sm">
                            Journal des Flux Mobile Money ({filtrées.length} opérations)
                        </h3>
                        <span className="text-xs text-slate-400">Rapprochement automatique basé sur la référence API</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Opérateur & Réf</th>
                                    <th className="px-4 py-3">Date & Heure</th>
                                    <th className="px-4 py-3">Tiers / Client</th>
                                    <th className="px-4 py-3 text-right">Montant Brut</th>
                                    <th className="px-4 py-3 text-right text-amber-700">Frais (1%)</th>
                                    <th className="px-4 py-3 text-right text-emerald-800 font-bold">Net Reçu</th>
                                    <th className="px-4 py-3 text-center">Compte 582</th>
                                    <th className="px-4 py-3 text-right">Statut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtrées.map((op) => (
                                    <tr key={op.id} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <span className={cn(
                                                    "w-2 h-2 rounded-full",
                                                    op.operateur === "WAVE" && "bg-blue-500",
                                                    op.operateur === "ORANGE_MONEY" && "bg-orange-500",
                                                    op.operateur === "MTN_MOMO" && "bg-amber-500"
                                                )} />
                                                <span className="font-bold text-slate-900">{op.operateur}</span>
                                            </div>
                                            <span className="text-[11px] text-slate-400 font-mono block mt-0.5">{op.reference}</span>
                                        </td>
                                        <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap">
                                            {op.date} <span className="text-slate-400 text-[11px]">{op.heure}</span>
                                        </td>
                                        <td className="px-4 py-3.5 font-semibold text-slate-800">
                                            {op.clientOuTiers}
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                            {op.montantBrut.toLocaleString("fr-FR")} F
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-amber-700 whitespace-nowrap">
                                            {op.fraisOperateur > 0 ? `-${op.fraisOperateur.toLocaleString("fr-FR")} F` : "0 F"}
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-black text-emerald-800 whitespace-nowrap">
                                            {op.montantNet.toLocaleString("fr-FR")} F
                                        </td>
                                        <td className="px-4 py-3.5 text-center">
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono font-bold text-slate-700 text-[11px]">
                                                {op.compte582}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                            {op.statutComptable === "LETTRE" ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                    Lettré
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => lettrerOperation(op.id)}
                                                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-[#003d3d] text-white hover:bg-[#002b2b]"
                                                    style={{ color: "#ffffff" }}
                                                >
                                                    Lettrer 1-Clic
                                                </button>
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
