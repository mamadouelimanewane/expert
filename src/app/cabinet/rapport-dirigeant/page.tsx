"use client";

import { useEffect, useState } from "react";
import {
    Briefcase,
    Printer,
    Download,
    TrendingUp,
    TrendingDown,
    AlertCircle,
    CheckCircle2,
    Calendar,
    Building2,
    DollarSign,
    PieChart,
    ShieldAlert,
    Clock,
    ChevronDown,
    Database
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useActiveDossier } from "@/context/ActiveDossierContext";

interface ClientData {
    id: string;
    nom: string;
    secteur: string;
    chiffreAffaires: number;
    variationCA: number;
    bfr: number;
    bfrJoursCA: number;
    tresorerieNette: number;
    chargesFixesMois: number;
    cashRunwayMois: number;
    seuilRentabilite: number;
    caf: number;
    margeBrutePct: number;
    pointsForts: string[];
    pointsVigilance: string[];
    recommandations: string[];
}

const CLIENTS_SAMPLE: ClientData[] = [
    {
        id: "c-1",
        nom: "Sahel Construction SA",
        secteur: "BTP & Génie Civil (Sénégal)",
        chiffreAffaires: 1_280_000_000,
        variationCA: 14.5,
        bfr: 245_000_000,
        bfrJoursCA: 70,
        tresorerieNette: 85_400_000,
        chargesFixesMois: 32_000_000,
        cashRunwayMois: 2.7,
        seuilRentabilite: 820_000_000,
        caf: 112_000_000,
        margeBrutePct: 38.2,
        pointsForts: [
            "Croissance solide du chiffre d'affaires (+14.5%) portée par les marchés publics et privés.",
            "Capacité d'Autofinancement (CAF) positive à 112M F CFA couvrant les annuités d'emprunt.",
            "Point mort franchi dès le 8ème mois de l'exercice (seuil à 820M F CFA)."
        ],
        pointsVigilance: [
            "Cash Runway sous surveillance (2.7 mois de liquidités d'avance).",
            "BFR élevé (70 jours de CA) causé par des retards de décomptes clients étatiques.",
            "Forte exposition aux délais de paiement des sous-traitants d'engins."
        ],
        recommandations: [
            "Mettre en place un programme d'affacturage ou d'escompte sur les décomptes certifiés.",
            "Négocier des acomptes à la commande de 30% systématiques sur les chantiers privés.",
            "Sécuriser une ligne de découvert de campagne de 50M F CFA auprès de la CBAO."
        ]
    },
    {
        id: "c-2",
        nom: "Société Ivoirienne de Banque (Partenaire SIB)",
        secteur: "Services Financiers & Gestion",
        chiffreAffaires: 3_450_000_000,
        variationCA: 8.2,
        bfr: 110_000_000,
        bfrJoursCA: 12,
        tresorerieNette: 490_000_000,
        chargesFixesMois: 68_000_000,
        cashRunwayMois: 7.2,
        seuilRentabilite: 1_850_000_000,
        caf: 420_000_000,
        margeBrutePct: 54.0,
        pointsForts: [
            "Structure financière très saine avec un Runway de plus de 7 mois de charges fixes.",
            "BFR très faible (12 jours) grâce au modèle d'encaissement direct des commissions.",
            "Marge brute d'élite (54%) supérieure à la médiane sectorielle UEMOA."
        ],
        pointsVigilance: [
            "Inflation prévisible des coûts de conformité réglementaire BCEAO / COBAC.",
            "Surliquidité dormante non rémunérée sur les comptes à vue."
        ],
        recommandations: [
            "Placer 200M F CFA de trésorerie excédentaire en DAT à 5.5% ou en bons du Trésor UEMOA.",
            "Optimiser la politique de dividende pour valoriser les fonds propres."
        ]
    }
];

export default function RapportDirigeantPage() {
    const { dossierActif } = useActiveDossier();
    const [selectedClientId, setSelectedClientId] = useState<string>("active-top");
    const [liveRapport, setLiveRapport] = useState<ClientData | null>(null);
    const [sourceType, setSourceType] = useState<string>("simulation");

    useEffect(() => {
        if (!/^[0-9a-fA-F]{24}$/.test(dossierActif.id)) {
            setLiveRapport(null);
            setSourceType("simulation");
            return;
        }
        fetch(`/api/cabinet/rapport-dirigeant?clientId=${dossierActif.id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((res) => {
                if (res?.rapport) {
                    setLiveRapport(res.rapport);
                    setSourceType(res.source || "factures_mongodb");
                } else {
                    setLiveRapport(null);
                    setSourceType("simulation");
                }
            })
            .catch(() => {
                setLiveRapport(null);
                setSourceType("simulation");
            });
    }, [dossierActif.id]);

    const clientBase = CLIENTS_SAMPLE.find((c) => c.id === selectedClientId) ?? CLIENTS_SAMPLE[0];
    const client =
        selectedClientId === "active-top"
            ? liveRapport ?? {
                  ...clientBase,
                  nom: dossierActif.nom,
                  secteur: `${dossierActif.forme} · ${dossierActif.pays} (${dossierActif.regimeFiscal})`,
              }
            : clientBase;

    const formatFCFA = (val: number) => {
        return (val / 1_000_000).toFixed(1) + " M FCFA";
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16 print:bg-white print:p-0">
            {/* Header Pennylane Vert Sapin - invisible à l'impression */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8 print:hidden">
                <div className="max-w-6xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Briefcase className="w-3.5 h-3.5" />
                                    Executive Storytelling
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 2 · Conseil de Gestion & Stratégie</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Rapport Dirigeant & Tableau de Bord Financier
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Synthèse décisionnelle claire, sans jargon comptable complexe : BFR, autonomie de trésorerie (Cash Runway), seuil de rentabilité et axes stratégiques recommandés.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <Printer className="w-4 h-4" />
                                Imprimer / Exporter PDF
                            </button>
                        </div>
                    </div>

                    {/* Sélecteur de dossier client */}
                    <div className="mt-6 flex items-center gap-3">
                        <span className="text-xs text-emerald-200/80 font-medium">Sélection du dossier :</span>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setSelectedClientId("active-top")}
                                className={cn(
                                    "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
                                    selectedClientId === "active-top"
                                        ? "bg-[#00f872] text-[#003d3d] shadow-sm"
                                        : "bg-white/10 hover:bg-white/15 text-white"
                                )}
                                style={selectedClientId !== "active-top" ? { color: "#ffffff" } : undefined}
                            >
                                {dossierActif.drapeau} Dossier actif : {dossierActif.nom}
                            </button>
                            {CLIENTS_SAMPLE.map((c) => (
                                <button
                                    key={c.id}
                                    onClick={() => setSelectedClientId(c.id)}
                                    className={cn(
                                        "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
                                        c.id === selectedClientId
                                            ? "bg-white text-[#003d3d] shadow-sm"
                                            : "bg-white/10 hover:bg-white/15 text-white"
                                    )}
                                    style={c.id !== selectedClientId ? { color: "#ffffff" } : undefined}
                                >
                                    {c.nom}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Document Dirigeant formaté pour l'impression & la lecture */}
            <div className="max-w-6xl mx-auto px-6 mt-8">
                {/* Entête du rapport */}
                <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs mb-8 print:border-none print:shadow-none print:p-0">
                    <div className="flex flex-col md:flex-row md:items-start justify-between pb-6 border-b border-slate-100 gap-4">
                        <div>
                            <div className="text-xs uppercase tracking-wider font-extrabold text-emerald-700 mb-1">
                                Cabinet 360 · Note de Conjoncture & Pilotage
                            </div>
                            <h2 className="text-2xl font-black text-slate-900">{client.nom}</h2>
                            <p className="text-xs text-slate-500 mt-1">{client.secteur} · Exercice de référence 2025/2026</p>
                        </div>
                        <div className="text-right flex flex-col md:items-end">
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#003d3d] text-white inline-flex items-center gap-1.5" style={{ color: "#ffffff" }}>
                                <Database className="w-3.5 h-3.5 text-[#00f872]" />
                                {selectedClientId === "active-top" && sourceType !== "simulation"
                                    ? sourceType === "balance_mongodb"
                                        ? "Données Réelles Balance MongoDB"
                                        : "Calculé depuis Factures MongoDB"
                                    : "Modèle de Conjoncture Démo"}
                            </span>
                            <span className="text-[11px] text-slate-400 mt-1">Cabinet 360 · Collège d&apos;Experts OHADA</span>
                        </div>
                    </div>

                    {/* 4 KPIs Majeurs Dirigeant */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
                        {/* KPI 1 : CA */}
                        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                            <span className="text-xs text-slate-500 font-medium">Chiffre d'Affaires</span>
                            <div className="text-2xl font-black text-slate-900 mt-1">
                                {formatFCFA(client.chiffreAffaires)}
                            </div>
                            <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 mt-1">
                                <TrendingUp className="w-3.5 h-3.5" /> +{client.variationCA}% vs N-1
                            </div>
                        </div>

                        {/* KPI 2 : Cash Runway */}
                        <div className={cn(
                            "rounded-2xl p-4 border",
                            client.cashRunwayMois < 3 ? "bg-amber-50/70 border-amber-200/60" : "bg-emerald-50/70 border-emerald-200/60"
                        )}>
                            <span className="text-xs text-slate-600 font-medium">Autonomie (Cash Runway)</span>
                            <div className={cn(
                                "text-2xl font-black mt-1",
                                client.cashRunwayMois < 3 ? "text-amber-900" : "text-emerald-900"
                            )}>
                                {client.cashRunwayMois} mois
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1">
                                Basé sur {formatFCFA(client.chargesFixesMois * 1_000_000)}/mois
                            </div>
                        </div>

                        {/* KPI 3 : BFR */}
                        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                            <span className="text-xs text-slate-500 font-medium">Besoin en Fonds de Roulement</span>
                            <div className="text-2xl font-black text-slate-900 mt-1">
                                {formatFCFA(client.bfr)}
                            </div>
                            <div className="text-xs font-semibold text-slate-600 mt-1">
                                {client.bfrJoursCA} jours de CA équivalent
                            </div>
                        </div>

                        {/* KPI 4 : CAF */}
                        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                            <span className="text-xs text-slate-500 font-medium">Autofinancement (CAF)</span>
                            <div className="text-2xl font-black text-emerald-700 mt-1">
                                {formatFCFA(client.caf)}
                            </div>
                            <div className="text-xs font-semibold text-emerald-600 mt-1">
                                Capacité d'investissement intacte
                            </div>
                        </div>
                    </div>

                    {/* Explications & Récit Stratégique (Executive Storytelling) */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
                        {/* Colonne 1 : Points Forts */}
                        <div className="bg-emerald-50/50 rounded-2xl p-5 border border-emerald-100">
                            <h3 className="font-bold text-emerald-950 text-sm flex items-center gap-2 mb-3">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                Points Forts & Réussites
                            </h3>
                            <ul className="space-y-2 text-xs text-slate-700">
                                {client.pointsForts.map((pt, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                                        <span>{pt}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Colonne 2 : Alertes & Points de Vigilance */}
                        <div className="bg-amber-50/50 rounded-2xl p-5 border border-amber-100">
                            <h3 className="font-bold text-amber-950 text-sm flex items-center gap-2 mb-3">
                                <ShieldAlert className="w-4 h-4 text-amber-600" />
                                Points de Vigilance
                            </h3>
                            <ul className="space-y-2 text-xs text-slate-700">
                                {client.pointsVigilance.map((pt, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                                        <span>{pt}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Colonne 3 : Recommandations du Cabinet */}
                        <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100">
                            <h3 className="font-bold text-blue-950 text-sm flex items-center gap-2 mb-3">
                                <Briefcase className="w-4 h-4 text-blue-600" />
                                Recommandations Immédiates
                            </h3>
                            <ul className="space-y-2 text-xs text-slate-700">
                                {client.recommandations.map((pt, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                                        <span>{pt}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    {/* Note de bas de page institutionnelle */}
                    <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between text-[11px] text-slate-400">
                        <span>Cabinet 360 · Solution Certifiée Conseil et Expertise Comptable OHADA</span>
                        <span>Document confidentiel réservé au Conseil d'Administration et à la Direction Générale</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
