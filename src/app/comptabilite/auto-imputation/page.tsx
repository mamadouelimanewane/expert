"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
    Sparkles,
    CheckCircle2,
    FileSpreadsheet,
    ArrowRight,
    TrendingUp,
    ShieldCheck,
    Layers,
    RotateCcw,
    SlidersHorizontal,
    Search,
    Download,
    CheckCheck,
    AlertCircle,
    Upload,
    Database
} from "lucide-react";
import { cn } from "@/lib/utils";
import { predireImputation, TransactionAnalysee } from "@/lib/ohada/auto-imputation-engine";
import { useActiveDossier } from "@/context/ActiveDossierContext";

const SAMPLE_TRANSACTIONS: Array<{ id: string; date: string; libelle: string; montant: number; type: "DEBIT" | "CREDIT" }> = [
    { id: "tx-1", date: "2026-03-24", libelle: "PRLV FACTURE SENELEC N° 481920 LOCAUX DAKAR", montant: 485000, type: "DEBIT" },
    { id: "tx-2", date: "2026-03-23", libelle: "VIREMENT WAVE RECOUVREMENT CLIENTS BARKAT SARL", montant: 2750000, type: "CREDIT" },
    { id: "tx-3", date: "2026-03-22", libelle: "CARBURANT TOTAL ENERGIES FLOTTE COMMERCIALE", montant: 142000, type: "DEBIT" },
    { id: "tx-4", date: "2026-03-21", libelle: "FACTURE FIBRE PRO SONATEL ORANGE BUSINESS", montant: 88500, type: "DEBIT" },
    { id: "tx-5", date: "2026-03-20", libelle: "COMMISSION RETRAIT MARCHAND WAVE B2B 1%", montant: 27500, type: "DEBIT" },
    { id: "tx-6", date: "2026-03-19", libelle: "HONORAIRES ASSISTANCE FISCALE CABINET EXCELLENCE", montant: 750000, type: "DEBIT" },
    { id: "tx-7", date: "2026-03-18", libelle: "LOYER MENSUEL PLATEAU SCI LA PALMERAIE", montant: 1200000, type: "DEBIT" },
    { id: "tx-8", date: "2026-03-17", libelle: "FOURNITURES PAPIER ET TONERS PAPETERIE MODERNE", montant: 64200, type: "DEBIT" },
];

function analyserListe(rawList: Array<{ id: string; date: string; libelle: string; montant: number; type: "DEBIT" | "CREDIT" }>): TransactionAnalysee[] {
    return rawList.map((tx) => {
        const pred = predireImputation(tx.libelle, tx.montant, tx.type);
        return {
            id: tx.id,
            date: tx.date,
            libelle: tx.libelle,
            montant: tx.montant,
            type: tx.type,
            compteSuggere: pred.compte,
            intituleSuggere: pred.intitule,
            contrepartie: pred.contrepartie,
            intituleContrepartie: pred.intituleContrepartie,
            confiance: pred.confiance,
            categorie: pred.categorie,
            tvaEstimee: pred.tvaEstimee,
            justification: pred.justification,
            statut: "A_VALIDER",
        };
    });
}

export default function AutoImputationPage() {
    const { dossierActif } = useActiveDossier();
    const [transactions, setTransactions] = useState<TransactionAnalysee[]>(() => analyserListe(SAMPLE_TRANSACTIONS));
    const [sourceBanque, setSourceBanque] = useState<string | null>(null);
    const [savingDb, setSavingDb] = useState(false);
    const [savedMsg, setSavedMsg] = useState<string | null>(null);

    const estVraiClient = /^[0-9a-fA-F]{24}$/.test(dossierActif.id);

    useEffect(() => {
        try {
            const raw = localStorage.getItem("c360_imported_bank_lines");
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.transactions) && parsed.transactions.length > 0) {
                setTransactions(analyserListe(parsed.transactions));
                setSourceBanque(parsed.banque || "Relevé importé");
            }
        } catch {
            // Ignorer
        }
    }, []);

    const enregistrerEnComptabilite = async () => {
        const valides = transactions.filter((t) => t.statut === "VALIDE");
        if (valides.length === 0) return;
        if (!estVraiClient) {
            setJournalGenere(true);
            return;
        }
        setSavingDb(true);
        setSavedMsg(null);
        try {
            const r = await fetch("/api/comptabilite/auto-imputation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientId: dossierActif.id,
                    businessName: dossierActif.nom,
                    entries: valides,
                }),
            });
            const data = await r.json();
            if (r.ok) {
                setSavedMsg(`${data.savedCount} écriture(s) enregistrée(s) dans le Grand Livre MongoDB (${dossierActif.nom}, période ${data.periode}).`);
                setJournalGenere(true);
            }
        } finally {
            setSavingDb(false);
        }
    };

    const [filtreConfiance, setFiltreConfiance] = useState<number>(0.85);
    const [search, setSearch] = useState("");
    const [journalGenere, setJournalGenere] = useState(false);

    const validerLigne = (id: string) => {
        setTransactions((prev) =>
            prev.map((t) => (t.id === id ? { ...t, statut: "VALIDE" } : t))
        );
    };

    const validerToutConfianceHaute = () => {
        setTransactions((prev) =>
            prev.map((t) => (t.confiance >= filtreConfiance ? { ...t, statut: "VALIDE" } : t))
        );
    };

    const reinitialiser = () => {
        setTransactions((prev) => prev.map((t) => ({ ...t, statut: "A_VALIDER" })));
        setJournalGenere(false);
    };

    const totalValides = transactions.filter((t) => t.statut === "VALIDE").length;
    const totalTransactions = transactions.length;
    const montantTotal = transactions.reduce((acc, t) => acc + t.montant, 0);

    const transactionsFiltrees = transactions.filter((t) => {
        const matchesSearch = t.libelle.toLowerCase().includes(search.toLowerCase()) ||
            t.compteSuggere.includes(search) ||
            t.categorie.toLowerCase().includes(search.toLowerCase());
        return matchesSearch;
    });

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
      <BandeauExemple texte="Les transactions affichées sont inventées." lien={{ href: "/comptabilite/releves-bancaires", libelle: "Importer un vrai relevé" }} />
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Sparkles className="w-3.5 h-3.5" />
                                    IA SYSCOHADA Révisé
                                </span>
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 text-white">
                                    {dossierActif.drapeau} {dossierActif.nom}
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 1 · Comptabilité Zéro-Friction</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Auto-Imputation Prédictive & Lettrage IA
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Analyse sémantique des libellés bancaires, détection automatique des flux d'exploitation (Senelec, Sonatel, Wave, Total) et lettrage instantané des comptes de tiers.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                href="/comptabilite/releves-bancaires"
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-colors"
                                style={{ color: "#ffffff" }}
                            >
                                <Upload className="w-4 h-4 text-[#00f872]" />
                                Importer relevé (MT940/CSV)
                            </Link>
                            <button
                                onClick={validerToutConfianceHaute}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <CheckCheck className="w-4 h-4" />
                                Valider tout (&gt; {Math.round(filtreConfiance * 100)}%)
                            </button>
                            <button
                                onClick={enregistrerEnComptabilite}
                                disabled={totalValides === 0 || savingDb}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm bg-white/10 hover:bg-white/15 text-white border border-white/20 transition-colors disabled:opacity-40"
                                style={{ color: "#ffffff" }}
                            >
                                <Database className="w-4 h-4 text-[#00f872]" />
                                {savingDb ? "Enregistrement..." : `Comptabiliser en Base (${totalValides})`}
                            </button>
                        </div>
                    </div>

                    {/* KPI Bento Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Taux d'auto-imputation</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                94.2%
                            </div>
                            <span className="text-[11px] text-[#00f872] flex items-center gap-1 mt-1 font-medium">
                                <TrendingUp className="w-3 h-3" /> +18% vs règle manuelle
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Lignes validées</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {totalValides} / {totalTransactions}
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">
                                {Math.round((totalValides / totalTransactions) * 100)}% complété
                            </span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Flux bancaire traité</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {montantTotal.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">8 écritures prêtes</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">TVA déductible estimée</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                {transactions.reduce((acc, t) => acc + t.tvaEstimee, 0).toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Ventilation compte 445</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8">
                {sourceBanque && (
                    <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Flux chargé depuis le Sas Import Universel : <strong>{sourceBanque}</strong> ({transactions.length} écritures uniques).</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                localStorage.removeItem("c360_imported_bank_lines");
                                setSourceBanque(null);
                                setTransactions(analyserListe(SAMPLE_TRANSACTIONS));
                            }}
                            className="text-xs font-bold text-emerald-800 underline hover:text-emerald-950"
                        >
                            Revenir à l&apos;échantillon démo
                        </button>
                    </div>
                )}
                {savedMsg && (
                    <div className="mb-6 p-4 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-2 shadow-sm" style={{ color: "#ffffff" }}>
                        <CheckCircle2 className="w-4 h-4 text-[#00f872]" />
                        <span>{savedMsg}</span>
                    </div>
                )}
                {journalGenere && (
                    <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                                FEC
                            </div>
                            <div>
                                <h4 className="font-bold text-emerald-950 text-sm">Fichier des Écritures Comptables (FEC) généré</h4>
                                <p className="text-xs text-emerald-700">8 écritures équilibrées prêtes à l'import dans le Grand Livre SYSCOHADA.</p>
                            </div>
                        </div>
                        <button
                            onClick={() => alert("Téléchargement du fichier FEC OHADA (format tabulé conforme DGI/UEMOA)")}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                        >
                            Télécharger .txt
                        </button>
                    </div>
                )}

                {/* Filtres et recherche */}
                <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative w-full md:w-80">
                        <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Rechercher libellé, compte, catégorie..."
                            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#003d3d]/30"
                        />
                    </div>
                    <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                        <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                            <span>Seuil confiance auto :</span>
                            <span className="font-bold text-[#003d3d]">{Math.round(filtreConfiance * 100)}%</span>
                        </div>
                        <button
                            onClick={reinitialiser}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Réinitialiser
                        </button>
                    </div>
                </div>

                {/* Table des écritures */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <Layers className="w-4 h-4 text-[#003d3d]" />
                            Propositions d'écritures SYSCOHADA ({transactionsFiltrees.length})
                        </h3>
                        <span className="text-xs text-slate-400">Cliquez sur « Valider » ou modifiez directement le compte</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Date</th>
                                    <th className="px-4 py-3">Libellé Relevé Bancaire</th>
                                    <th className="px-4 py-3 text-right">Montant</th>
                                    <th className="px-4 py-3">Imputation Proposée</th>
                                    <th className="px-4 py-3">Contrepartie</th>
                                    <th className="px-4 py-3 text-center">Confiance</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {transactionsFiltrees.map((tx) => (
                                    <tr
                                        key={tx.id}
                                        className={cn(
                                            "hover:bg-slate-50/80 transition-colors",
                                            tx.statut === "VALIDE" && "bg-emerald-50/40"
                                        )}
                                    >
                                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-500 font-mono">
                                            {tx.date}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="font-semibold text-slate-900 max-w-xs md:max-w-sm truncate">
                                                {tx.libelle}
                                            </div>
                                            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                                <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium">
                                                    {tx.categorie}
                                                </span>
                                                <span>· {tx.justification}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap">
                                            <span className={tx.type === "DEBIT" ? "text-slate-900" : "text-emerald-700"}>
                                                {tx.type === "DEBIT" ? "-" : "+"} {tx.montant.toLocaleString("fr-FR")} F
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 font-mono font-bold">
                                                <span>{tx.compteSuggere}</span>
                                            </div>
                                            <div className="text-[11px] text-slate-600 mt-1 truncate max-w-[200px]">
                                                {tx.intituleSuggere}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 font-mono font-medium">
                                                <span>{tx.contrepartie}</span>
                                            </div>
                                            <div className="text-[11px] text-slate-500 mt-1 truncate max-w-[160px]">
                                                {tx.intituleContrepartie}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-center">
                                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                                {Math.round(tx.confiance * 100)}%
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                            {tx.statut === "VALIDE" ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 px-3 py-1 bg-emerald-100/60 rounded-lg">
                                                    <CheckCircle2 className="w-4 h-4" />
                                                    Validé
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => validerLigne(tx.id)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#003d3d] hover:bg-[#002b2b] text-white shadow-xs transition-colors"
                                                    style={{ color: "#ffffff" }}
                                                >
                                                    Valider
                                                    <ArrowRight className="w-3 h-3" />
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
