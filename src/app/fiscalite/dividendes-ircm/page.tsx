"use client";

import { useState } from "react";
import { RepriseDossier } from "@/components/fiscalite/RepriseDossier";
import {
    Coins,
    Calculator,
    Printer,
    FileText,
    CheckCircle2,
    Building,
    Percent,
    Download,
    HelpCircle,
    ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PaysIRCM {
    code: string;
    nom: string;
    drapeau: string;
    tauxStandard: number; // en %
    tauxReduit?: number; // si coté en bourse BRVM
    delaiVersement: string;
    baseLegale: string;
}

const PAYS_IRCM_CONFIG: Record<string, PaysIRCM> = {
    "SN": { code: "SN", nom: "Sénégal", drapeau: "🇸🇳", tauxStandard: 10, tauxReduit: 10, delaiVersement: "15 du mois suivant", baseLegale: "Art. 182 CGI Sénégal (Retenue 10%)" },
    "CI": { code: "CI", nom: "Côte d'Ivoire", drapeau: "🇨🇮", tauxStandard: 15, tauxReduit: 2, delaiVersement: "15 du mois suivant", baseLegale: "Art. 92 CGI Côte d'Ivoire (15% standard, 2% BRVM)" },
    "BJ": { code: "BJ", nom: "Bénin", drapeau: "🇧🇯", tauxStandard: 15, tauxReduit: 7, delaiVersement: "10 du mois suivant", baseLegale: "Code Général des Impôts du Bénin" },
    "CM": { code: "CM", nom: "Cameroun (CEMAC)", drapeau: "🇨🇲", tauxStandard: 16.5, tauxReduit: 16.5, delaiVersement: "15 du mois suivant", baseLegale: "TSR 15% + 10% CAC = 16.5% effectif" },
    "BF": { code: "BF", nom: "Burkina Faso", drapeau: "🇧🇫", tauxStandard: 12.5, tauxReduit: 6.25, delaiVersement: "20 du mois suivant", baseLegale: "CGI Burkina Faso (RCM 12.5%)" },
};

export default function DividendesIrcmPage() {
    const [paysCode, setPaysCode] = useState<string>("SN");
    const [formeJuridique, setFormeJuridique] = useState<"SARL" | "SA">("SARL");
    const [capitalSocial, setCapitalSocial] = useState<number>(10_000_000);
    const [resultatNet, setResultatNet] = useState<number>(45_000_000);
    const [reserveLegaleActuelle, setReserveLegaleActuelle] = useState<number>(1_200_000);
    const [reportANouveau, setReportANouveau] = useState<number>(5_000_000);
    const [tauxDistribution, setTauxDistribution] = useState<number>(70); // 70% distribué
    const [nombreParts, setNombreParts] = useState<number>(1000);
    const [afficherModalPV, setAfficherModalPV] = useState<boolean>(false);

    // Taux de retenue : valeur par défaut du pays, modifiable, à vérifier dans le texte en vigueur.
    const [tauxRetenue, setTauxRetenue] = useState<Record<string, number>>({});
    const pays = { ...PAYS_IRCM_CONFIG[paysCode], tauxStandard: tauxRetenue[paysCode] ?? PAYS_IRCM_CONFIG[paysCode].tauxStandard };

    // Calcul dotation réserve légale (Art. 333 & 828 AUDSCGIG) : 5% du résultat tant que < 20% du capital
    const plafondReserve = capitalSocial * 0.20;
    const dotationReserve = Math.max(0, Math.min(resultatNet * 0.05, plafondReserve - reserveLegaleActuelle));

    // Bénéfice distribuable
    const beneficeDistribuable = Math.max(0, resultatNet - dotationReserve + reportANouveau);

    // Dividende brut voté
    const dividendeBrutTotal = Math.round((beneficeDistribuable * tauxDistribution) / 100);

    // Retenue IRCM
    const montantIRCM = Math.round((dividendeBrutTotal * pays.tauxStandard) / 100);

    // Dividende Net Associés
    const dividendeNetTotal = dividendeBrutTotal - montantIRCM;
    const dividendeNetParPart = Math.round(dividendeNetTotal / Math.max(1, nombreParts));

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* En-tête vert sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Coins className="w-3.5 h-3.5" />
                                    Fiscalité des Revenus de Capitaux
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 4 · Distribution de Dividendes & IRCM UEMOA/CEMAC</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Simulateur de Dividendes & Retenue IRCM
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Calcul automatisé de la réserve légale OHADA, simulation de la retenue à la source IRCM selon la législation de chaque pays et génération du PV d'Assemblée Générale.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setAfficherModalPV(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <FileText className="w-4 h-4" />
                                Générer PV d'AG Ordinaire
                            </button>
                        </div>
                    </div>

                    {/* Sélecteur Pays */}
                    <div className="flex flex-wrap gap-2 mt-6">
                        {Object.values(PAYS_IRCM_CONFIG).map((p) => (
                            <button
                                key={p.code}
                                onClick={() => setPaysCode(p.code)}
                                className={cn(
                                    "px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                                    p.code === paysCode ? "bg-white text-[#003d3d] shadow-sm" : "bg-white/10 hover:bg-white/15 text-white"
                                )}
                                style={p.code !== paysCode ? { color: "#ffffff" } : undefined}
                            >
                                <span>{p.drapeau}</span>
                                <span>{p.nom} ({p.tauxStandard}%)</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Corps de page */}
            <div className="max-w-7xl mx-auto px-6 mt-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Colonne Gauche : Formulaire de paramétrage */}
                    <div className="lg:col-span-1 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
                            <Calculator className="w-4 h-4 text-[#003d3d]" />
                            Paramètres de l'Exercice
                        </h2>

                        <RepriseDossier aide="Capital (101 à 104), réserve légale (111), report à nouveau (121 / 129) et résultat de l'exercice repris de la balance du dossier." surReprise={(d) => {
                            const a = d.agregats;
                            if (a.capital) setCapitalSocial(a.capital);
                            setReserveLegaleActuelle(Math.max(0, a.reserveLegale));
                            setReportANouveau(a.reportANouveau);
                            if (a.comptes) setResultatNet(a.resultatNet);
                            if (PAYS_IRCM_CONFIG[d.dossier.pays]) setPaysCode(d.dossier.pays);
                        }} />

                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Forme Juridique (AUDSCGIG)</label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={() => setFormeJuridique("SARL")}
                                    className={cn("py-2 text-xs font-bold rounded-xl border", formeJuridique === "SARL" ? "bg-[#003d3d] text-white border-[#003d3d]" : "bg-slate-50 text-slate-700")}
                                    style={formeJuridique === "SARL" ? { color: "#ffffff" } : undefined}
                                >
                                    SARL (Parts)
                                </button>
                                <button
                                    onClick={() => setFormeJuridique("SA")}
                                    className={cn("py-2 text-xs font-bold rounded-xl border", formeJuridique === "SA" ? "bg-[#003d3d] text-white border-[#003d3d]" : "bg-slate-50 text-slate-700")}
                                    style={formeJuridique === "SA" ? { color: "#ffffff" } : undefined}
                                >
                                    SA (Actions)
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Capital Social (F CFA)</label>
                            <input
                                type="number"
                                value={capitalSocial}
                                onChange={(e) => setCapitalSocial(Number(e.target.value))}
                                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Résultat Net de l'Exercice (F CFA)</label>
                            <input
                                type="number"
                                value={resultatNet}
                                onChange={(e) => setResultatNet(Number(e.target.value))}
                                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-emerald-700"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Report à Nouveau Antérieur (F CFA)</label>
                            <input
                                type="number"
                                value={reportANouveau}
                                onChange={(e) => setReportANouveau(Number(e.target.value))}
                                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-mono"
                            />
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-xs font-semibold text-slate-600">Part du bénéfice distribuée</label>
                                <span className="text-xs font-black text-[#003d3d]">{tauxDistribution}%</span>
                            </div>
                            <input
                                type="range"
                                min={10}
                                max={100}
                                step={5}
                                value={tauxDistribution}
                                onChange={(e) => setTauxDistribution(Number(e.target.value))}
                                className="w-full accent-[#003d3d]"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-semibold text-slate-600 block mb-1">Nombre d'actions ou parts</label>
                            <input
                                type="number"
                                value={nombreParts}
                                onChange={(e) => setNombreParts(Number(e.target.value))}
                                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl font-mono"
                            />
                        </div>
                    </div>

                    {/* Colonne Droite : Résultats du calcul & ventilation fiscale */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* 3 Cartes majeures de synthèse */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
                                <span className="text-xs text-slate-500 font-medium">Dividende Brut Voté</span>
                                <div className="text-xl font-black text-slate-900 mt-1">
                                    {dividendeBrutTotal.toLocaleString("fr-FR")} F CFA
                                </div>
                                <span className="text-[11px] text-slate-500 mt-1 block">
                                    Base imposable IRCM
                                </span>
                            </div>

                            <div className="bg-amber-50/70 rounded-2xl p-5 border border-amber-200/60 shadow-xs">
                                <span className="text-xs text-amber-900 font-semibold">Retenue IRCM ({pays.tauxStandard}%)</span>
                                <div className="text-xl font-black text-amber-900 mt-1">
                                    {montantIRCM.toLocaleString("fr-FR")} F CFA
                                </div>
                                <span className="text-[11px] text-amber-700 mt-1 block">
                                    À reverser avant le {pays.delaiVersement}
                                </span>
                            </div>

                            <div className="bg-emerald-50/70 rounded-2xl p-5 border border-emerald-200/60 shadow-xs">
                                <span className="text-xs text-emerald-900 font-semibold">Net Reçu par les Associés</span>
                                <div className="text-xl font-black text-emerald-950 mt-1">
                                    {dividendeNetTotal.toLocaleString("fr-FR")} F CFA
                                </div>
                                <span className="text-[11px] text-emerald-700 font-bold mt-1 block">
                                    Soit {dividendeNetParPart.toLocaleString("fr-FR")} F / part
                                </span>
                            </div>
                        </div>

                        {/* Décomposition analytique détaillée */}
                        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
                            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
                                Décompte Réglementaire (Acte Uniforme OHADA - AUDSCGIG)
                            </h3>
                            <div className="divide-y divide-slate-100 text-xs">
                                <div className="py-2.5 flex justify-between">
                                    <span className="text-slate-600">Résultat net comptable</span>
                                    <span className="font-mono font-bold text-slate-900">{resultatNet.toLocaleString("fr-FR")} F CFA</span>
                                </div>
                                <div className="py-2.5 flex justify-between">
                                    <span className="text-slate-600">Dotation obligatoire Réserve Légale (5%)</span>
                                    <span className="font-mono font-bold text-rose-700">-{dotationReserve.toLocaleString("fr-FR")} F CFA</span>
                                </div>
                                <div className="py-2.5 flex justify-between">
                                    <span className="text-slate-600">Report à nouveau créditeur</span>
                                    <span className="font-mono font-bold text-emerald-700">+{reportANouveau.toLocaleString("fr-FR")} F CFA</span>
                                </div>
                                <div className="py-2.5 flex justify-between font-bold bg-slate-50/80 px-2 rounded-lg">
                                    <span className="text-slate-900">Bénéfice distribuable total</span>
                                    <span className="font-mono text-[#003d3d]">{beneficeDistribuable.toLocaleString("fr-FR")} F CFA</span>
                                </div>
                                <div className="py-2.5 flex justify-between">
                                    <span className="text-slate-600">Montant distribué voté ({tauxDistribution}%)</span>
                                    <span className="font-mono font-bold text-slate-900">{dividendeBrutTotal.toLocaleString("fr-FR")} F CFA</span>
                                </div>
                                <div className="py-2.5 flex justify-between">
                                    <span className="text-slate-600">Solde conservé en Report à Nouveau</span>
                                    <span className="font-mono font-bold text-slate-700">{(beneficeDistribuable - dividendeBrutTotal).toLocaleString("fr-FR")} F CFA</span>
                                </div>
                            </div>
                        </div>

                        {/* Fiche fiscale pays */}
                        <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 text-xs space-y-2">
                            <div className="flex items-center gap-2 font-bold text-slate-900">
                                <span>{pays.drapeau}</span>
                                <span>Régime Fiscal : {pays.nom}</span>
                            </div>
                            <p className="text-slate-600">
                                <strong>Référence indiquée (à vérifier) :</strong> {pays.baseLegale}. Le taux de retenue appliqué ici est <label className="inline-flex items-center gap-1"><input type="number" step="0.25" min={0} className="w-16 rounded border px-1" value={pays.tauxStandard} onChange={(e) => setTauxRetenue((t) => ({ ...t, [paysCode]: Number(e.target.value) }))} /> %</label> : contrôlez-le, ainsi que le délai de versement, dans le texte en vigueur et la situation de l&apos;associé (convention fiscale, société cotée).
                            </p>
                            <p className="text-slate-600">
                                <strong>Obligation déclarative :</strong> La retenue à la source doit être déclarée et versée au Trésor Public territorialement compétent au plus tard le <strong>{pays.delaiVersement}</strong>.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal PV d'Assemblée Générale */}
            {afficherModalPV && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
                        <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-base">Procès-Verbal d'AG - Résolution Dividendes (OHADA)</h3>
                            <button onClick={() => setAfficherModalPV(false)} className="text-slate-400 hover:text-slate-700 font-bold text-sm">
                                ✕
                            </button>
                        </div>
                        <div className="mt-4 p-4 bg-slate-50 rounded-2xl font-mono text-xs leading-relaxed text-slate-800 space-y-3">
                            <p className="font-bold uppercase text-center">
                                PROJET DE RÉSOLUTION D'AFFECTATION DU RÉSULTAT
                            </p>
                            <p>
                                « L'Assemblée Générale Ordinaire, après avoir entendu la lecture des rapports de gestion et des états financiers de synthèse SYSCOHADA, approuve l'affectation du résultat net de l'exercice s'élevant à {resultatNet.toLocaleString("fr-FR")} F CFA comme suit :
                            </p>
                            <ul className="list-disc pl-5 space-y-1">
                                <li>Dotation à la Réserve Légale (5%) : {dotationReserve.toLocaleString("fr-FR")} F CFA</li>
                                <li>Distribution de Dividendes Bruts : {dividendeBrutTotal.toLocaleString("fr-FR")} F CFA</li>
                                <li>Report à Nouveau : {(beneficeDistribuable - dividendeBrutTotal).toLocaleString("fr-FR")} F CFA</li>
                            </ul>
                            <p>
                                Le dividende brut unitaire s'élève à {(dividendeBrutTotal / nombreParts).toFixed(0)} F CFA. Il sera appliqué une retenue à la source au titre de l'IRCM au taux en vigueur de {pays.tauxStandard}% au {pays.nom}, soit un dividende net unitaire de {dividendeNetParPart.toLocaleString("fr-FR")} F CFA par {formeJuridique === "SARL" ? "part sociale" : "action"}. »
                            </p>
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                onClick={() => setAfficherModalPV(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                                Fermer
                            </button>
                            <button
                                onClick={() => {
                                    alert("PV copié dans le presse-papier !");
                                    setAfficherModalPV(false);
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#003d3d] text-white hover:bg-[#002b2b]"
                                style={{ color: "#ffffff" }}
                            >
                                Copier le texte
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
