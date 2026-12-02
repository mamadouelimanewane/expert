"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
    Landmark,
    Upload,
    FileSpreadsheet,
    CheckCircle2,
    AlertTriangle,
    Sparkles,
    ArrowRight,
    CopyCheck,
    ShieldCheck,
    Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
    analyserReleveBancaire,
    EXEMPLES_RELEVES,
    type ResultatParsingReleve
} from "@/lib/ohada/bank-statement-parser";

export const STORAGE_KEY_IMPORT_BANQUE = "c360_imported_bank_lines";

export default function ImportUniverselBanquePage() {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [rawText, setRawText] = useState<string>(EXEMPLES_RELEVES.CBAO);
    const [resultat, setResultat] = useState<ResultatParsingReleve>(() =>
        analyserReleveBancaire(EXEMPLES_RELEVES.CBAO)
    );
    const [fileName, setFileName] = useState<string>("exemple_cbao_senegal.csv");

    const analyserTexte = (contenu: string, nom?: string) => {
        setRawText(contenu);
        if (nom) setFileName(nom);
        setResultat(analyserReleveBancaire(contenu));
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        analyserTexte(text, file.name);
    };

    const envoyerVersAutoImputation = () => {
        if (resultat.lignesUniques.length === 0) return;
        const payload = resultat.lignesUniques.map((l) => ({
            id: l.id,
            date: l.date,
            libelle: l.libelle,
            montant: l.montant,
            type: l.type,
        }));
        try {
            localStorage.setItem(STORAGE_KEY_IMPORT_BANQUE, JSON.stringify({
                banque: resultat.banqueLabel,
                importedAt: new Date().toISOString(),
                transactions: payload,
            }));
        } catch {
            // Ignorer quota storage
        }
        router.push("/comptabilite/auto-imputation?source=import-universel");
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
                                    <Landmark className="w-3.5 h-3.5" />
                                    Open Banking UEMOA / CEMAC
                                </span>
                                <span className="text-xs text-emerald-200/80">MT940 · CBAO · SGBCI · Ecobank · Coris Bank</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Sas Universel d&apos;Import Bancaire Multi-Banques
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Déposez n&apos;importe quel relevé bancaire africain (CSV ou SWIFT MT940) : détection automatique de l&apos;établissement, déduplication anti-doublon et injection directe vers l&apos;Auto-Imputation IA.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={envoyerVersAutoImputation}
                                disabled={resultat.lignesUniques.length === 0}
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-extrabold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-md transition-all transform active:scale-95 disabled:opacity-50"
                            >
                                <Sparkles className="w-4 h-4" />
                                Injecter {resultat.lignesUniques.length} lignes vers Auto-Imputation IA
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* KPI Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Banque détectée</span>
                            <div className="text-sm font-bold text-white mt-1 truncate" style={{ color: "#ffffff" }}>
                                {resultat.banqueLabel}
                            </div>
                            <span className="text-[11px] text-[#00f872] mt-1 block font-mono">{resultat.formatDetecte} · {resultat.devise}</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Lignes valides prêtes</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {resultat.lignesUniques.length} écritures
                            </div>
                            <span className="text-[11px] text-amber-300 mt-1 block">
                                {resultat.nbDoublons > 0 ? `${resultat.nbDoublons} doublon(s) neutralisé(s)` : "0 doublon détecté"}
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Total Débits</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                -{resultat.totalDebits.toLocaleString("fr-FR")} {resultat.devise}
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Décaissements relevé</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Total Crédits</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                +{resultat.totalCredits.toLocaleString("fr-FR")} {resultat.devise}
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1 block">Encaissements relevé</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
                {/* Zone Upload + Exemples 1-Clic */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                            <Upload className="w-4 h-4 text-[#003d3d]" />
                            1. Importer un fichier relevé
                        </h2>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv,.txt,.mt940,.sta,.tsv"
                            onChange={handleFileUpload}
                            className="hidden"
                        />
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full py-8 px-4 rounded-2xl border-2 border-dashed border-emerald-300 hover:border-[#003d3d] bg-emerald-50/40 hover:bg-emerald-50 transition flex flex-col items-center justify-center gap-2 text-center"
                        >
                            <FileSpreadsheet className="w-8 h-8 text-[#003d3d]" />
                            <span className="text-xs font-bold text-[#003d3d]">Cliquer pour choisir un relevé</span>
                            <span className="text-[11px] text-slate-500">Formats : .csv, .txt, .mt940, .sta</span>
                        </button>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl">
                            <span>Fichier actif :</span>
                            <span className="font-mono font-bold text-slate-800 truncate max-w-[180px]">{fileName}</span>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                            <span className="text-[11px] font-bold uppercase text-slate-400 block mb-2">
                                Tester un relevé bancaire type :
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => analyserTexte(EXEMPLES_RELEVES.CBAO, "releve_cbao_sn.csv")} className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-emerald-100 text-slate-800 transition">🇸🇳 CBAO</button>
                                <button onClick={() => analyserTexte(EXEMPLES_RELEVES.SGBCI, "extrait_sgbci_ci.csv")} className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-emerald-100 text-slate-800 transition">🇨🇮 SGBCI</button>
                                <button onClick={() => analyserTexte(EXEMPLES_RELEVES.ECOBANK, "ecobank_omniplus.csv")} className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-emerald-100 text-slate-800 transition">🌍 Ecobank</button>
                                <button onClick={() => analyserTexte(EXEMPLES_RELEVES.MT940, "swift_mt940.sta")} className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-emerald-100 text-slate-800 transition">🏦 MT940</button>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="font-bold text-sm text-slate-900">2. Contenu brut analysé (éditable en direct)</h2>
                            <button
                                type="button"
                                onClick={() => analyserTexte("", "vide")}
                                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Vider
                            </button>
                        </div>
                        <textarea
                            value={rawText}
                            onChange={(e) => analyserTexte(e.target.value, "saisie_manuelle.txt")}
                            rows={10}
                            className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#003d3d]/25"
                            placeholder="Collez ici les lignes d'un relevé CSV ou SWIFT MT940..."
                        />
                    </div>
                </div>

                {/* Aperçu normalisé + Doublons */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <CopyCheck className="w-4 h-4 text-[#003d3d]" />
                            3. Lignes Normalisées &amp; Contrôle Anti-Doublon ({resultat.lignes.length})
                        </h3>
                        <span className="text-xs text-slate-500">
                            Les doublons détectés (empreinte identique) sont automatiquement exclus de l&apos;envoi vers la comptabilité.
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Référence</th>
                                    <th className="px-4 py-3">Libellé Normalisé</th>
                                    <th className="px-4 py-3 text-right">Montant</th>
                                    <th className="px-4 py-3 text-center">Contrôle Anti-Doublon</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {resultat.lignes.map((l) => (
                                    <tr key={l.id} className={cn("hover:bg-slate-50/70", l.estDoublon && "bg-amber-50/60 opacity-75")}>
                                        <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">{l.date}</td>
                                        <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">{l.reference}</td>
                                        <td className="px-4 py-3 font-semibold text-slate-900">{l.libelle}</td>
                                        <td className={cn("px-4 py-3 text-right font-mono font-bold whitespace-nowrap", l.type === "CREDIT" ? "text-emerald-700" : "text-slate-900")}>
                                            {l.type === "CREDIT" ? "+" : "-"} {l.montant.toLocaleString("fr-FR")} {resultat.devise}
                                        </td>
                                        <td className="px-4 py-3 text-center whitespace-nowrap">
                                            {l.estDoublon ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                                                    <AlertTriangle className="w-3 h-3" /> Doublon écarté
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                                                    <ShieldCheck className="w-3 h-3" /> Unique · Prêt
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {resultat.lignes.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                            Aucune ligne bancaire détectée. Choisissez un exemple ou importez un fichier CSV / MT940.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
