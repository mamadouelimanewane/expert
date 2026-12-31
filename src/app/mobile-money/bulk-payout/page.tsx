"use client";

import { useState } from "react";
import {
    Send,
    Smartphone,
    Users,
    Briefcase,
    CheckCircle2,
    Clock,
    AlertCircle,
    Download,
    ShieldCheck,
    Layers,
    FileSpreadsheet,
    ArrowRight,
    RefreshCw,
    Lock
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
    DestinatairePayout,
    calculerFraisPayout,
    genererEcritureComptablePayout
} from "@/lib/ohada/bulk-payout-engine";

const SALARIES_INITIAUX: DestinatairePayout[] = [
    { id: "sal-1", type: "SALARIE", nom: "Amadou Moustapha Fall", matriculeOuRef: "MAT-041", telephone: "+221 77 641 20 89", operateur: "WAVE", montantNet: 645_000, statut: "EN_ATTENTE", compteOHADA: "421100" },
    { id: "sal-2", type: "SALARIE", nom: "Fatou Bintou Ndiaye", matriculeOuRef: "MAT-042", telephone: "+221 78 512 88 14", operateur: "WAVE", montantNet: 520_000, statut: "EN_ATTENTE", compteOHADA: "421100" },
    { id: "sal-3", type: "SALARIE", nom: "Ousmane Diallo", matriculeOuRef: "MAT-043", telephone: "+221 76 990 41 25", operateur: "ORANGE_MONEY", montantNet: 480_000, statut: "EN_ATTENTE", compteOHADA: "421100" },
    { id: "sal-4", type: "SALARIE", nom: "Aissatou Sow", matriculeOuRef: "MAT-044", telephone: "+221 77 310 95 62", operateur: "WAVE", montantNet: 750_000, statut: "EN_ATTENTE", compteOHADA: "421100" },
    { id: "sal-5", type: "SALARIE", nom: "Ibrahima Sarr", matriculeOuRef: "MAT-045", telephone: "+221 78 204 11 30", operateur: "WAVE", montantNet: 390_000, statut: "EN_ATTENTE", compteOHADA: "421100" },
];

const FOURNISSEURS_INITIAUX: DestinatairePayout[] = [
    { id: "fourn-1", type: "FOURNISSEUR", nom: "Sococim Industries (Cimenterie)", matriculeOuRef: "FACT-2026-089", telephone: "+221 77 800 12 34", operateur: "WAVE", montantNet: 2_450_000, statut: "EN_ATTENTE", compteOHADA: "401100" },
    { id: "fourn-2", type: "FOURNISSEUR", nom: "Station TotalEnergies Bel-Air", matriculeOuRef: "FACT-2026-112", telephone: "+221 78 440 55 60", operateur: "WAVE", montantNet: 680_000, statut: "EN_ATTENTE", compteOHADA: "401100" },
    { id: "fourn-3", type: "FOURNISSEUR", nom: "Sonatel Entreprises Fibre", matriculeOuRef: "FACT-2026-301", telephone: "+221 77 100 20 20", operateur: "ORANGE_MONEY", montantNet: 240_000, statut: "EN_ATTENTE", compteOHADA: "401100" },
];

export default function BulkPayoutPage() {
    const [ongletActif, setOngletActif] = useState<"SALAIRES" | "FOURNISSEURS">("SALAIRES");
    const [salaries, setSalaries] = useState<DestinatairePayout[]>(SALARIES_INITIAUX);
    const [fournisseurs, setFournisseurs] = useState<DestinatairePayout[]>(FOURNISSEURS_INITIAUX);
    const [modalSecurite, setModalSecurite] = useState(false);
    const [otpCode, setOtpCode] = useState("");
    const [executionTerminee, setExecutionTerminee] = useState(false);

    const listeActive = ongletActif === "SALAIRES" ? salaries : fournisseurs;
    const totalNet = listeActive.reduce((acc, b) => acc + b.montantNet, 0);
    const totalFrais = listeActive.reduce((acc, b) => acc + calculerFraisPayout(b.montantNet, b.operateur), 0);
    const totalGlobal = totalNet + totalFrais;

    const executerVirements = () => {
        if (ongletActif === "SALAIRES") {
            setSalaries((prev) => prev.map((s) => ({ ...s, statut: "EXECUTE" })));
        } else {
            setFournisseurs((prev) => prev.map((f) => ({ ...f, statut: "EXECUTE" })));
        }
        setExecutionTerminee(true);
        setModalSecurite(false);
    };

    const ecritureGeneree = genererEcritureComptablePayout({
        type: ongletActif,
        operateur: "WAVE",
        totalNet,
        frais: totalFrais,
    });

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Send className="w-3.5 h-3.5" />
                                    Fintech Exécution
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 4 · Émission de Virements de Masse (Bulk Payout)</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Paiements groupés par mobile money
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Règlement direct des salaires et factures fournisseurs via Wave Business et Orange Money B2B, avec calcul automatique des frais et lettrage comptable instantané.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setModalSecurite(true)}
                                disabled={executionTerminee}
                                className={cn(
                                    "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-all transform active:scale-95",
                                    executionTerminee
                                        ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                                        : "bg-[#00f872] hover:bg-[#00e265] text-[#003d3d]"
                                )}
                            >
                                <Lock className="w-4 h-4" />
                                {executionTerminee ? "Virements Exécutés" : "Exécuter les Virements"}
                            </button>
                        </div>
                    </div>

                    {/* KPI Cards Strip */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Net à Décaisser</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                {totalNet.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">{listeActive.length} bénéficiaires</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Frais Payout (0.8% - 1%)</span>
                            <div className="text-xl font-bold text-amber-300 mt-0.5">
                                {totalFrais.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Imputés en 631100</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Total Débit Compte 582</span>
                            <div className="text-xl font-bold text-[#00f872] mt-0.5">
                                {totalGlobal.toLocaleString("fr-FR")} F CFA
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Solde Wave Marchand requis</span>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3.5 border border-white/10">
                            <span className="text-xs text-emerald-100/70 font-medium">Sécurité & Traçabilité</span>
                            <div className="text-xl font-bold text-white mt-0.5" style={{ color: "#ffffff" }}>
                                2FA Token
                            </div>
                            <span className="text-[11px] text-emerald-200 mt-1">Conforme BCEAO / GIM</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
                {executionTerminee && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between animate-in fade-in">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <div>
                                <h4 className="font-bold text-emerald-950 text-sm">Virements Mobile Money transmis avec succès</h4>
                                <p className="text-xs text-emerald-700">
                                    {listeActive.length} bénéficiaires crédités. Écriture comptable équilibrée générée sur le compte 582100.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => alert("Simulation : aucun bordereau n'est produit et aucun paiement n'est envoyé. Les paiements groupés se font depuis l'espace de votre banque ou de votre opérateur.")}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                        >
                            Télécharger Bordereau
                        </button>
                    </div>
                )}

                {/* Sélecteur d'onglet : Salaires vs Fournisseurs */}
                <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                    <button
                        onClick={() => {
                            setOngletActif("SALAIRES");
                            setExecutionTerminee(false);
                        }}
                        className={cn(
                            "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                            ongletActif === "SALAIRES"
                                ? "bg-[#003d3d] text-white shadow-sm"
                                : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
                        )}
                        style={ongletActif === "SALAIRES" ? { color: "#ffffff" } : undefined}
                    >
                        <Users className="w-4 h-4" />
                        Paiement des Salaires Nets ({salaries.length})
                    </button>
                    <button
                        onClick={() => {
                            setOngletActif("FOURNISSEURS");
                            setExecutionTerminee(false);
                        }}
                        className={cn(
                            "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                            ongletActif === "FOURNISSEURS"
                                ? "bg-[#003d3d] text-white shadow-sm"
                                : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
                        )}
                        style={ongletActif === "FOURNISSEURS" ? { color: "#ffffff" } : undefined}
                    >
                        <Briefcase className="w-4 h-4" />
                        Règlement Factures Fournisseurs ({fournisseurs.length})
                    </button>
                </div>

                {/* Tableau des bénéficiaires */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h3 className="font-bold text-slate-900 text-sm">
                            {ongletActif === "SALAIRES" ? "Salariés à Régler" : "Fournisseurs à Régler"}
                        </h3>
                        <span className="text-xs text-slate-400">Vérifiez les numéros Wave/OM avant confirmation</span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Bénéficiaire</th>
                                    <th className="px-4 py-3">Réf / Matricule</th>
                                    <th className="px-4 py-3">Numéro Mobile</th>
                                    <th className="px-4 py-3">Opérateur</th>
                                    <th className="px-4 py-3 text-right">Montant Net</th>
                                    <th className="px-4 py-3 text-right text-amber-700">Frais Est.</th>
                                    <th className="px-4 py-3 text-center">Compte SYSCOHADA</th>
                                    <th className="px-4 py-3 text-right">Statut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {listeActive.map((b) => (
                                    <tr key={b.id} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3.5 font-bold text-slate-900">
                                            {b.nom}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono text-slate-500">
                                            {b.matriculeOuRef}
                                        </td>
                                        <td className="px-4 py-3.5 font-mono text-slate-700">
                                            {b.telephone}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <span className={cn(
                                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold",
                                                b.operateur === "WAVE" && "bg-blue-100 text-blue-800",
                                                b.operateur === "ORANGE_MONEY" && "bg-orange-100 text-orange-800"
                                            )}>
                                                {b.operateur === "WAVE" ? "🌊 Wave" : "🍊 OM"}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                                            {b.montantNet.toLocaleString("fr-FR")} F CFA
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-amber-700 whitespace-nowrap">
                                            {calculerFraisPayout(b.montantNet, b.operateur).toLocaleString("fr-FR")} F
                                        </td>
                                        <td className="px-4 py-3.5 text-center">
                                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                                {b.compteOHADA}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                            {b.statut === "EXECUTE" ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                    Payé
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                                    <Clock className="w-3 h-3 text-slate-400" />
                                                    En attente
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Schéma de l'Écriture Comptable SYSCOHADA Automatique */}
                <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
                    <h3 className="font-bold text-slate-900 text-sm pb-3 border-b border-slate-100 flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-[#003d3d]" />
                        Écriture Comptable Générée dans le Journal des Opérations Diverses (OD)
                    </h3>
                    <div className="overflow-x-auto mt-4">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-2.5">Compte</th>
                                    <th className="px-4 py-2.5">Libellé Écriture</th>
                                    <th className="px-4 py-2.5 text-right">Débit</th>
                                    <th className="px-4 py-2.5 text-right">Crédit</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono">
                                {ecritureGeneree.lignes.map((l, i) => (
                                    <tr key={i} className="hover:bg-slate-50/50">
                                        <td className="px-4 py-2.5 font-bold text-slate-900">{l.compte}</td>
                                        <td className="px-4 py-2.5 font-sans text-slate-700">{l.intitule}</td>
                                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                                            {l.debit > 0 ? `${l.debit.toLocaleString("fr-FR")} F` : "-"}
                                        </td>
                                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                                            {l.credit > 0 ? `${l.credit.toLocaleString("fr-FR")} F` : "-"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Sécurité Validation 2FA */}
            {modalSecurite && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
                        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#003d3d] flex items-center justify-center">
                                <Lock className="w-5 h-5 text-[#003d3d]" />
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-900 text-sm">Confirmation de Paiement 2FA</h3>
                                <p className="text-xs text-slate-500">Autorisation de décaissement Wave Business</p>
                            </div>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-2xl text-xs space-y-2">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Montant net :</span>
                                <span className="font-bold font-mono text-slate-900">{totalNet.toLocaleString("fr-FR")} F CFA</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Frais opérateur :</span>
                                <span className="font-bold font-mono text-amber-700">{totalFrais.toLocaleString("fr-FR")} F CFA</span>
                            </div>
                            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                                <span className="text-slate-900">Total débité :</span>
                                <span className="font-mono text-[#003d3d]">{totalGlobal.toLocaleString("fr-FR")} F CFA</span>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-700 block mb-1">
                                Code OTP reçu par SMS sur le mobile du dirigeant
                            </label>
                            <input
                                type="text"
                                placeholder="Ex: 849201"
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value)}
                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-center text-lg tracking-widest font-bold focus:outline-none focus:ring-2 focus:ring-[#003d3d]/30"
                            />
                        </div>

                        <div className="flex justify-end gap-3 pt-2">
                            <button
                                onClick={() => setModalSecurite(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                                Annuler
                            </button>
                            <button
                                onClick={executerVirements}
                                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#003d3d] hover:bg-[#002b2b] text-white shadow-sm"
                                style={{ color: "#ffffff" }}
                            >
                                Valider & Envoyer les Fonds
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
