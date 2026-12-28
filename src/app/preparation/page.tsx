"use client";

import { useState, useEffect } from "react";
import { FileCog, CheckSquare, FileSignature, Printer, Save, AlertCircle, FileText, Package, Factory, Calculator, BarChart3, Plus, Download, Upload, Search, TrendingUp, DollarSign, Boxes, Wrench, ClipboardList, Target, Layers, Edit3, Trash2, Eye, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

type MissionType = "standard" | "inventory" | "costing" | "analytical";

interface PrepDocument {
    id: string;
    title: string;
    type: "contract" | "checklist" | "memo";
    status: "pending" | "draft" | "validated";
    mandatory: boolean;
    lastModified?: string;
}

interface FixedAsset {
    id: string;
    code: string;
    designation: string;
    category: string;
    acquisitionDate: string;
    acquisitionValue: number;
    amortization: number;
    netValue: number;
    location: string;
    status: "active" | "disposed" | "missing";
}

interface Product {
    id: string;
    code: string;
    name: string;
    category: string;
    directMaterials: number;
    directLabor: number;
    overheads: number;
    totalCost: number;
    sellingPrice: number;
    margin: number;
}

interface AnalyticalCenter {
    id: string;
    code: string;
    name: string;
    type: "production" | "distribution" | "admin";
    revenue: number;
    costs: number;
    result: number;
}

// Ces documents n'ont pas de backend de persistance : ils affichaient
// auparavant des statuts ("Validé", "Brouillon") et des dates de
// modification fictifs comme s'ils reflétaient un vrai travail déjà
// effectué. Tous démarrent désormais "À faire", sans date inventée.
const MISSION_TEMPLATES: PrepDocument[] = [
    { id: "1", title: "Acceptation de Mandat & Risques (NEO)", type: "checklist", status: "pending", mandatory: true },
    { id: "2", title: "Lettre de Mission (Modèle ONECCA)", type: "contract", status: "pending", mandatory: true },
    { id: "3", title: "Déclaration d'Indépendance", type: "checklist", status: "pending", mandatory: true },
    { id: "4", title: "Plan de Mission & Budget", type: "memo", status: "pending", mandatory: false },
];

const MOCK_ASSETS: FixedAsset[] = [
    { id: "1", code: "IMM-001", designation: "Bâtiment Principal", category: "Construction", acquisitionDate: "15/03/2020", acquisitionValue: 250000000, amortization: 25000000, netValue: 225000000, location: "Siège Abidjan", status: "active" },
    { id: "2", code: "MAT-045", designation: "Machine de Production A", category: "Matériel Industriel", acquisitionDate: "10/06/2022", acquisitionValue: 45000000, amortization: 9000000, netValue: 36000000, location: "Atelier 1", status: "active" },
    { id: "3", code: "VEH-012", designation: "Camion de Livraison", category: "Matériel de Transport", acquisitionDate: "22/01/2023", acquisitionValue: 18000000, amortization: 3600000, netValue: 14400000, location: "Parc Auto", status: "active" },
    { id: "4", code: "INF-089", designation: "Serveur Dell PowerEdge", category: "Matériel Informatique", acquisitionDate: "05/09/2021", acquisitionValue: 3500000, amortization: 2333333, netValue: 1166667, location: "Salle Serveur", status: "active" },
];

// Le calcul des coûts de revient par produit et l'analyse par centre analytique
// nécessitent une saisie manuelle des données de production — aucun module
// de comptabilité analytique n'est encore branché sur une source réelle.
const MOCK_PRODUCTS: Product[] = [];
const MOCK_CENTERS: AnalyticalCenter[] = [];

export default function MissionPrepPage() {
    const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
    const [selectedClient, setSelectedClient] = useState("");
    const [missionType, setMissionType] = useState<MissionType>("standard");
    const [fixedAssets, setFixedAssets] = useState<FixedAsset[]>([]);
    const [assetsLoading, setAssetsLoading] = useState(true);

    useEffect(() => {
        fetch("/api/clients").then(r => r.json()).then(d => {
            const list = (d.clients ?? []).map((c: any) => ({ id: c.id, name: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() }));
            setClients(list);
            if (list.length > 0) setSelectedClient(list[0].name);
        });
        fetch("/api/audit/fixed-assets").then(r => r.json()).then(d => {
            setFixedAssets((d.assets ?? []).map((a: any) => ({
                id: a.id, code: a.code, designation: a.label, category: a.category,
                acquisitionDate: new Date(a.purchaseDate).toLocaleDateString("fr-FR"),
                acquisitionValue: a.value, amortization: 0,
                netValue: a.value, location: a.location || a.client?.companyName || "—",
                status: a.status === "FOUND" ? "active" : a.status === "DISPOSED" ? "disposed" : a.status === "MISSING" ? "missing" : "active",
            })));
        }).finally(() => setAssetsLoading(false));
    }, []);
    const [selectedDoc, setSelectedDoc] = useState<PrepDocument | null>(MISSION_TEMPLATES[1]);
    const [docContent, setDocContent] = useState(`LETTRE DE MISSION

ENTRE LES SOUSSIGNÉS :

Le Cabinet [NOM_CABINET], Société d'Expertise Comptable inscrite au Tableau de l'Ordre sous le n°..., 
Représenté par [NOM_EXPERT], Expert-Comptable Diplômé.
Ci-après désigné "Le Cabinet"

ET

${selectedClient}
[ADRESSE_CLIENT]
Représentée par [NOM_DIRIGEANT]
Ci-après désignée "Le Client"

1. OBJET DE LA MISSION
La présente mission a pour objet : Tenue de comptabilité et Établissement des comptes annuels (Système Normal OHADA).

2. OBLIGATIONS DU CABINET
Le Cabinet s'engage à respecter les normes professionnelles de l'Ordre...`);

    const [showMissionReport, setShowMissionReport] = useState(false);
    const [isGeneratingMissionReport, setIsGeneratingMissionReport] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [missionReport, setMissionReport] = useState({
        title: "",
        summary: "",
        technical: "",
        findings: "",
        recommendations: "",
        conclusion: ""
    });

    const generateMissionReport = () => {
        // Génération de rapport IA non configurée : aucune analyse fabriquée
        // n'est présentée comme réelle. Voir src/lib/llm.ts pour le câblage futur.
        setMissionReport({
            title: "Génération de rapport IA non configurée",
            summary: "La rédaction automatique de rapport de mission n'est pas encore disponible. Rédigez votre rapport manuellement ci-dessous ou activez l'intégration IA dans les paramètres du cabinet.",
            technical: "",
            findings: "",
            recommendations: "",
            conclusion: ""
        });
        setShowMissionReport(true);
    };


    const renderStandardMission = () => (
        <div className="h-full flex gap-6">
            {/* Sidebar: Context & Checklist */}
            <div className="w-96 flex flex-col gap-6">
                {/* Client Selector (Context) */}
                <div className="apix-card">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">Dossier Client</label>
                    <select
                        value={selectedClient}
                        onChange={(e) => setSelectedClient(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-white focus:outline-none focus:border-primary font-medium"
                    >
                        {clients.map(c => <option key={c.id}>{c.name}</option>)}
                    </select>
                    <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 p-2 rounded border border-emerald-500/20">
                        <CheckSquare className="w-4 h-4" />
                        <span>Exercice 2024 ouvert</span>
                    </div>
                </div>

                {/* Documents List */}
                <div className="flex-1 glass-card rounded-2xl border border-slate-700/50 overflow-hidden flex flex-col">
                    <div className="p-4 bg-slate-900/50 border-b border-slate-700/50 flex justify-between items-center">
                        <h3 className="font-bold text-white flex items-center gap-2">
                            <FileCog className="w-4 h-4 text-cyan-400" />
                            Documents Requis
                        </h3>
                        <span className="text-xs bg-slate-800 px-2 py-1 rounded-full text-slate-400">1/4</span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-1">
                        {MISSION_TEMPLATES.map(doc => (
                            <div
                                key={doc.id}
                                onClick={() => setSelectedDoc(doc)}
                                className={cn(
                                    "p-3 rounded-xl border cursor-pointer transition-all group relative",
                                    selectedDoc?.id === doc.id
                                        ? "bg-slate-800 border-primary"
                                        : "bg-transparent border-transparent hover:bg-slate-800/50"
                                )}
                            >
                                <div className="flex justify-between items-start">
                                    <span className={cn(
                                        "font-medium text-sm pr-6",
                                        selectedDoc?.id === doc.id ? "text-white" : "text-slate-300"
                                    )}>{doc.title}</span>
                                    {doc.mandatory && (
                                        <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                                    )}
                                </div>

                                <div className="flex items-center gap-2 mt-2">
                                    <span className={cn(
                                        "text-[10px] px-1.5 py-0.5 rounded border uppercase font-bold",
                                        doc.status === "validated" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                                            doc.status === "draft" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                                                "bg-slate-700 text-slate-500 border-slate-600"
                                    )}>
                                        {doc.status === "pending" ? "À faire" : doc.status === "draft" ? "Brouillon" : "Validé"}
                                    </span>
                                    {doc.lastModified && <span className="text-[10px] text-slate-600">Modifié: {doc.lastModified}</span>}
                                </div>

                                {selectedDoc?.id === doc.id && (
                                    <div className="absolute right-0 top-0 bottom-0 w-1 bg-primary rounded-r-xl" />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Editor / Preview Area */}
            <div className="flex-1 glass-card rounded-2xl border border-slate-700/50 flex flex-col overflow-hidden">
                {selectedDoc ? (
                    <>
                        <div className="p-4 border-b border-slate-700/50 bg-slate-900/50 flex justify-between items-center">
                            <div>
                                <h2 className="text-lg font-bold text-white">{selectedDoc.title}</h2>
                                <p className="text-xs text-slate-500">Modèle standard mis à jour le 01/01/2024 • ONECCA</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => window.print()} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium border border-slate-700 flex items-center gap-2">
                                    <Printer className="w-4 h-4" />
                                    Imprimer
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 bg-slate-100 text-slate-900 p-8 overflow-y-auto">
                            <div className="max-w-3xl mx-auto bg-white shadow-xl min-h-[800px] p-4 sm:p-8 lg:p-12">
                                {/* Document Mock */}
                                <div className="flex justify-between items-start mb-12 border-b-2 border-slate-900 pb-4">
                                    <div>
                                        <h1 className="text-2xl font-bold uppercase tracking-widest">Cabinet 360</h1>
                                        <p className="text-xs text-slate-500">Abidjan, Plateau, Immeuble Trade Center</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-bold">Réf: {selectedDoc.id}-2024</p>
                                        <p className="text-sm">Date: 25/05/2024</p>
                                    </div>
                                </div>

                                <textarea
                                    className="w-full h-[350px] sm:h-[450px] lg:h-[600px] resize-none focus:outline-none text-sm font-serif leading-relaxed"
                                    value={docContent}
                                    onChange={(e) => setDocContent(e.target.value)}
                                />

                                <div className="mt-12 pt-8 border-t border-slate-200 flex justify-between">
                                    <div className="text-center">
                                        <p className="text-sm font-bold mb-16">Le Cabinet</p>
                                        <p className="text-xs italic text-slate-400">(Signature Expert)</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="text-sm font-bold mb-16">Le Client</p>
                                        <p className="text-xs italic text-slate-400">Lu et approuvé</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                        <FileText className="w-16 h-16 mb-4 opacity-20" />
                        <p>Sélectionnez un document pour l'éditer</p>
                    </div>
                )}
            </div>
        </div>
    );

    const renderInventoryMission = () => (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="page-title flex items-center gap-3">
                        <Package className="w-7 h-7 text-cyan-400" />
                        Mission Inventaire des Immobilisations
                    </h2>
                    <p className="page-subtitle">Recensement physique, rapprochement comptable et valorisation</p>
                </div>
                <div className="flex gap-3">
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold border border-slate-700 flex items-center gap-2">
                        <Upload className="w-4 h-4" />
                        Importer Excel
                    </button>
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg font-bold shadow-lg shadow-cyan-500/25 flex items-center gap-2">
                        <Plus className="w-4 h-4" />
                        Nouvelle Immobilisation
                    </button>
                </div>
            </div>

            {/* Stats Cards */}
            {/* Calculees a partir des immobilisations reellement enregistrees
                (fixedAssets, chargees via /api/audit/fixed-assets). L'amortissement
                cumule n'est pas suivi par ce module (voir mapping ci-dessus, valeur
                fixee a 0) : la VNC affichee est donc egale a la valeur d'acquisition. */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatCard icon={Boxes} label="Total Immobilisations" value={String(fixedAssets.length)} color="cyan" />
                <StatCard icon={DollarSign} label="Valeur Brute" value={`${Math.round(fixedAssets.reduce((s, a) => s + a.acquisitionValue, 0)).toLocaleString("fr-FR")} FCFA`} color="emerald" />
                <StatCard icon={TrendingUp} label="Amortissements" value={`${Math.round(fixedAssets.reduce((s, a) => s + a.amortization, 0)).toLocaleString("fr-FR")} FCFA`} color="amber" />
                <StatCard icon={Target} label="Valeur Nette Comptable" value={`${Math.round(fixedAssets.reduce((s, a) => s + a.netValue, 0)).toLocaleString("fr-FR")} FCFA`} color="indigo" />
            </div>

            {/* Filters & Search */}
            <div className="apix-card flex gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Rechercher par code, désignation, localisation..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
                    />
                </div>
                <select className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-cyan-500">
                    <option>Toutes catégories</option>
                    <option>Construction</option>
                    <option>Matériel Industriel</option>
                    <option>Matériel de Transport</option>
                    <option>Matériel Informatique</option>
                </select>
                <select className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white text-sm focus:outline-none focus:border-cyan-500">
                    <option>Tous statuts</option>
                    <option>Actif</option>
                    <option>Cédé</option>
                    <option>Manquant</option>
                </select>
            </div>

            {/* Assets Table */}
            <div className="glass-card rounded-2xl border border-slate-700/50 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full apix-table">
                        <thead>
                            <tr className="border-b border-slate-700/50 bg-slate-900/50">
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Code</th>
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Désignation</th>
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Catégorie</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Valeur Acquisition</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Amortissement</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">VNC</th>
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Localisation</th>
                                <th className="text-center p-4 text-xs font-bold text-slate-500 uppercase">Statut</th>
                                <th className="text-center p-4 text-xs font-bold text-slate-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {!assetsLoading && fixedAssets.length === 0 && (
                                <tr><td colSpan={9} className="p-8 text-center text-sm text-slate-500">Aucune immobilisation enregistrée.</td></tr>
                            )}
                            {fixedAssets.map((asset) => (
                                <tr key={asset.id} className="border-b border-slate-800/30 hover:bg-slate-800/20 transition-colors">
                                    <td className="p-4 text-sm font-mono text-cyan-400">{asset.code}</td>
                                    <td className="p-4 text-sm text-white font-medium">{asset.designation}</td>
                                    <td className="p-4 text-sm text-slate-400">{asset.category}</td>
                                    <td className="p-4 text-sm text-right font-mono text-slate-300">{Math.round(asset.acquisitionValue).toLocaleString("fr-FR")} FCFA</td>
                                    <td className="p-4 text-sm text-right font-mono text-amber-400">{Math.round(asset.amortization).toLocaleString("fr-FR")} FCFA</td>
                                    <td className="p-4 text-sm text-right font-mono text-emerald-400 font-bold">{Math.round(asset.netValue).toLocaleString("fr-FR")} FCFA</td>
                                    <td className="p-4 text-sm text-slate-400">{asset.location}</td>
                                    <td className="p-4 text-center">
                                        <span className={cn(
                                            "px-2 py-1 rounded-full text-xs font-bold",
                                            asset.status === "active" ? "bg-emerald-500/10 text-emerald-400" :
                                                asset.status === "disposed" ? "bg-slate-700 text-slate-400" :
                                                    "bg-rose-500/10 text-rose-400"
                                        )}>
                                            {asset.status === "active" ? "Actif" : asset.status === "disposed" ? "Cédé" : "Manquant"}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Eye className="w-4 h-4 text-slate-400" />
                                            </button>
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Edit3 className="w-4 h-4 text-slate-400" />
                                            </button>
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Trash2 className="w-4 h-4 text-rose-400" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Actions Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-cyan-500/50 transition-all text-left group">
                    <Download className="w-6 h-6 text-cyan-400 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Exporter Inventaire</h4>
                    <p className="text-xs text-slate-500 mt-1">Format Excel avec photos</p>
                </button>
                <button
                    onClick={generateMissionReport}
                    disabled={isGeneratingMissionReport}
                    className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-emerald-500/50 transition-all text-left group disabled:opacity-50"
                >
                    <ClipboardList className="w-6 h-6 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">{isGeneratingMissionReport ? "Génération..." : "Rapport de Mission"}</h4>
                    <p className="text-xs text-slate-500 mt-1">Générer rapport final IA</p>
                </button>
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-primary/50 transition-all text-left group">
                    <Zap className="w-6 h-6 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Rapprochement Auto</h4>
                    <p className="text-xs text-slate-500 mt-1">IA vs Comptabilité</p>
                </button>
            </div>
        </div>
    );

    const renderCostingMission = () => (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="page-title flex items-center gap-3">
                        <Calculator className="w-7 h-7 text-amber-400" />
                        Calcul des Coûts de Revient - Production
                    </h2>
                    <p className="page-subtitle">Méthode des coûts complets (Matières + MOD + Charges indirectes)</p>
                </div>
                <div className="flex gap-3">
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold border border-slate-700 flex items-center gap-2">
                        <Factory className="w-4 h-4" />
                        Paramètres Clés
                    </button>
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-bold shadow-lg shadow-amber-500/25 flex items-center gap-2">
                        <Plus className="w-4 h-4" />
                        Nouveau Produit
                    </button>
                </div>
            </div>

            {/* Stats Cards — calcules sur MOCK_PRODUCTS, vide tant que la saisie
                manuelle de structure de coûts n'est pas disponible (voir note plus haut). */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatCard icon={Boxes} label="Produits Suivis" value={String(MOCK_PRODUCTS.length)} color="amber" />
                <StatCard icon={DollarSign} label="Coût Moyen" value={MOCK_PRODUCTS.length > 0 ? `${Math.round(MOCK_PRODUCTS.reduce((s, p) => s + p.totalCost, 0) / MOCK_PRODUCTS.length).toLocaleString()} FCFA` : "—"} color="emerald" />
                <StatCard icon={TrendingUp} label="Marge Moyenne" value={MOCK_PRODUCTS.length > 0 ? `${(MOCK_PRODUCTS.reduce((s, p) => s + p.margin, 0) / MOCK_PRODUCTS.length).toFixed(1)}%` : "—"} color="cyan" />
                <StatCard icon={Target} label="Taux de Marge Cible" value="—" color="indigo" />
            </div>

            {/* Products Table */}
            <div className="glass-card rounded-2xl border border-slate-700/50 overflow-hidden">
                <div className="p-4 bg-slate-900/50 border-b border-slate-700/50">
                    <h3 className="font-bold text-white flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-amber-400" />
                        Analyse des Coûts de Revient par Produit
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full apix-table">
                        <thead>
                            <tr className="border-b border-slate-700/50 bg-slate-900/50">
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Code</th>
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Produit</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Matières</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">MOD</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Charges Ind.</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Coût Total</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Prix Vente</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Marge %</th>
                                <th className="text-center p-4 text-xs font-bold text-slate-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {MOCK_PRODUCTS.length === 0 && (
                                <tr><td colSpan={9} className="p-8 text-center text-sm text-slate-500">Aucun produit — la saisie de la structure de coûts n'est pas encore disponible.</td></tr>
                            )}
                            {MOCK_PRODUCTS.map((product) => (
                                <tr key={product.id} className="border-b border-slate-800/30 hover:bg-slate-800/20 transition-colors">
                                    <td className="p-4 text-sm font-mono text-amber-400">{product.code}</td>
                                    <td className="p-4 text-sm text-white font-medium">{product.name}</td>
                                    <td className="p-4 text-sm text-right font-mono text-slate-300">{product.directMaterials.toLocaleString()}</td>
                                    <td className="p-4 text-sm text-right font-mono text-slate-300">{product.directLabor.toLocaleString()}</td>
                                    <td className="p-4 text-sm text-right font-mono text-slate-300">{product.overheads.toLocaleString()}</td>
                                    <td className="p-4 text-sm text-right font-mono text-cyan-400 font-bold">{product.totalCost.toLocaleString()}</td>
                                    <td className="p-4 text-sm text-right font-mono text-emerald-400">{product.sellingPrice.toLocaleString()}</td>
                                    <td className="p-4 text-sm text-right font-mono">
                                        <span className={cn(
                                            "font-bold",
                                            product.margin >= 30 ? "text-emerald-400" :
                                                product.margin >= 25 ? "text-amber-400" :
                                                    "text-rose-400"
                                        )}>
                                            {product.margin.toFixed(1)}%
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Eye className="w-4 h-4 text-slate-400" />
                                            </button>
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Edit3 className="w-4 h-4 text-slate-400" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Actions Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-amber-500/50 transition-all text-left group">
                    <BarChart3 className="w-6 h-6 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Analyse Comparative</h4>
                    <p className="text-xs text-slate-500 mt-1">Comparer aux standards OHADA</p>
                </button>
                <button
                    onClick={generateMissionReport}
                    disabled={isGeneratingMissionReport}
                    className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-emerald-500/50 transition-all text-left group disabled:opacity-50"
                >
                    <ClipboardList className="w-6 h-6 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">{isGeneratingMissionReport ? "Génération..." : "Rapport de Coûts IA"}</h4>
                    <p className="text-xs text-slate-500 mt-1">Générer rapport de rentabilité</p>
                </button>
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-primary/50 transition-all text-left group">
                    <Download className="w-6 h-6 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Exporter Fiches Coûts</h4>
                    <p className="text-xs text-slate-500 mt-1">PDF individuel par produit</p>
                </button>
            </div>
        </div>
    );

    const renderAnalyticalMission = () => (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="page-title flex items-center gap-3">
                        <Layers className="w-7 h-7 text-primary" />
                        Comptabilité Analytique par Centre
                    </h2>
                    <p className="page-subtitle">Analyse de rentabilité par centre de responsabilité</p>
                </div>
                <div className="flex gap-3">
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold border border-slate-700 flex items-center gap-2">
                        <Wrench className="w-4 h-4" />
                        Clés de Répartition
                    </button>
                    <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-primary hover:brightness-110 text-white rounded-lg font-bold shadow-lg shadow-primary/25 flex items-center gap-2">
                        <Plus className="w-4 h-4" />
                        Nouveau Centre
                    </button>
                </div>
            </div>

            {/* Stats Cards — calcules sur MOCK_CENTERS, vide tant que la saisie
                manuelle par centre analytique n'est pas disponible (voir note plus haut). */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <StatCard icon={Layers} label="Centres Actifs" value={String(MOCK_CENTERS.length)} color="indigo" />
                <StatCard icon={DollarSign} label="Chiffre d'Affaires" value={MOCK_CENTERS.length > 0 ? `${Math.round(MOCK_CENTERS.reduce((s, c) => s + c.revenue, 0)).toLocaleString("fr-FR")} FCFA` : "—"} color="emerald" />
                <StatCard icon={TrendingUp} label="Charges Totales" value={MOCK_CENTERS.length > 0 ? `${Math.round(MOCK_CENTERS.reduce((s, c) => s + c.costs, 0)).toLocaleString("fr-FR")} FCFA` : "—"} color="rose" />
                <StatCard icon={Target} label="Résultat Global" value={MOCK_CENTERS.length > 0 ? `${Math.round(MOCK_CENTERS.reduce((s, c) => s + c.result, 0)).toLocaleString("fr-FR")} FCFA` : "—"} color="cyan" />
            </div>

            {/* Centers Table */}
            <div className="glass-card rounded-2xl border border-slate-700/50 overflow-hidden">
                <div className="p-4 bg-slate-900/50 border-b border-slate-700/50">
                    <h3 className="font-bold text-white flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-primary" />
                        Tableau de Bord Analytique par Centre
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full apix-table">
                        <thead>
                            <tr className="border-b border-slate-700/50 bg-slate-900/50">
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Code</th>
                                <th className="text-left p-4 text-xs font-bold text-slate-500 uppercase">Centre de Responsabilité</th>
                                <th className="text-center p-4 text-xs font-bold text-slate-500 uppercase">Type</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Produits</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Charges</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Résultat</th>
                                <th className="text-right p-4 text-xs font-bold text-slate-500 uppercase">Taux Marge</th>
                                <th className="text-center p-4 text-xs font-bold text-slate-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {MOCK_CENTERS.length === 0 && (
                                <tr><td colSpan={8} className="p-8 text-center text-sm text-slate-500">Aucun centre analytique — ce module nécessite une saisie manuelle non encore disponible.</td></tr>
                            )}
                            {MOCK_CENTERS.map((center) => (
                                <tr key={center.id} className="border-b border-slate-800/30 hover:bg-slate-800/20 transition-colors">
                                    <td className="p-4 text-sm font-mono text-primary">{center.code}</td>
                                    <td className="p-4 text-sm text-white font-medium">{center.name}</td>
                                    <td className="p-4 text-center">
                                        <span className={cn(
                                            "px-2 py-1 rounded-full text-xs font-bold",
                                            center.type === "production" ? "bg-amber-500/10 text-amber-400" :
                                                center.type === "distribution" ? "bg-emerald-500/10 text-emerald-400" :
                                                    "bg-slate-700 text-slate-400"
                                        )}>
                                            {center.type === "production" ? "Production" : center.type === "distribution" ? "Distribution" : "Admin"}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-right font-mono text-emerald-400">{Math.round(center.revenue).toLocaleString("fr-FR")} FCFA</td>
                                    <td className="p-4 text-sm text-right font-mono text-rose-400">{Math.round(center.costs).toLocaleString("fr-FR")} FCFA</td>
                                    <td className="p-4 text-sm text-right font-mono font-bold">
                                        <span className={center.result >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                            {Math.round(center.result).toLocaleString("fr-FR")} FCFA
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-right font-mono">
                                        {center.revenue > 0 ? (
                                            <span className={cn(
                                                "font-bold",
                                                (center.result / center.revenue * 100) >= 70 ? "text-emerald-400" :
                                                    (center.result / center.revenue * 100) >= 50 ? "text-amber-400" :
                                                        "text-slate-400"
                                            )}>
                                                {((center.result / center.revenue) * 100).toFixed(1)}%
                                            </span>
                                        ) : (
                                            <span className="text-slate-600">N/A</span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Eye className="w-4 h-4 text-slate-400" />
                                            </button>
                                            <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-1.5 hover:bg-slate-700 rounded transition-colors">
                                                <Edit3 className="w-4 h-4 text-slate-400" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Actions Footer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-primary/50 transition-all text-left group">
                    <TrendingUp className="w-6 h-6 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Simulation Seuil</h4>
                    <p className="text-xs text-slate-500 mt-1">Calculer point mort par centre</p>
                </button>
                <button
                    onClick={generateMissionReport}
                    disabled={isGeneratingMissionReport}
                    className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-emerald-500/50 transition-all text-left group disabled:opacity-50"
                >
                    <ClipboardList className="w-6 h-6 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">{isGeneratingMissionReport ? "Génération..." : "Rapport Analytique IA"}</h4>
                    <p className="text-xs text-slate-500 mt-1">Générer synthèse de performance</p>
                </button>
                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="p-4 glass-card rounded-xl border border-slate-700/50 hover:border-primary/50 transition-all text-left group">
                    <Save className="w-6 h-6 text-primary mb-2 group-hover:scale-110 transition-transform" />
                    <h4 className="font-bold text-white text-sm">Clôtures Périodiques</h4>
                    <p className="text-xs text-slate-500 mt-1">Figer les résultats du mois</p>
                </button>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Mission Type Selector */}
            <div className="tabs-scroll flex gap-3 p-2 glass-card rounded-2xl border border-slate-700/50 w-fit">
                <MissionTypeButton
                    icon={FileSignature}
                    label="Mission Standard"
                    active={missionType === "standard"}
                    onClick={() => setMissionType("standard")}
                />
                <MissionTypeButton
                    icon={Package}
                    label="Inventaire Immobilisations"
                    active={missionType === "inventory"}
                    onClick={() => setMissionType("inventory")}
                />
                <MissionTypeButton
                    icon={Calculator}
                    label="Coûts de Revient"
                    active={missionType === "costing"}
                    onClick={() => setMissionType("costing")}
                />
                <MissionTypeButton
                    icon={Layers}
                    label="Comptabilité Analytique"
                    active={missionType === "analytical"}
                    onClick={() => setMissionType("analytical")}
                />
            </div>

            {/* Content based on mission type */}
            <div className="flex-1 min-h-0">
                {missionType === "standard" && renderStandardMission()}
                {missionType === "inventory" && renderInventoryMission()}
                {missionType === "costing" && renderCostingMission()}
                {missionType === "analytical" && renderAnalyticalMission()}
            </div>

            {/* AI Report Modal */}
            {showMissionReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
                    <div className="bg-white rounded-3xl w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
                        {/* Modal Header */}
                        <div className="bg-primary p-6 text-white flex justify-between items-center">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/20 rounded-lg">
                                    <ClipboardList className="w-6 h-6 text-primary-foreground/70" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold">{missionReport.title}</h3>
                                    <p className="text-primary-foreground/70 text-sm">Mission effectuée pour {selectedClient} • Mai 2024</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="flex items-center gap-2 bg-primary/50 px-3 py-1.5 rounded-full border border-primary">
                                    <span className="text-xs font-medium text-primary-foreground/70">Mode Édition</span>
                                    <button
                                        onClick={() => setIsEditMode(!isEditMode)}
                                        className={cn(
                                            "w-10 h-5 rounded-full p-1 transition-colors relative",
                                            isEditMode ? "bg-amber-500" : "bg-slate-700"
                                        )}
                                    >
                                        <div className={cn(
                                            "w-3 h-3 bg-white rounded-full transition-transform",
                                            isEditMode ? "translate-x-5" : "translate-x-0"
                                        )} />
                                    </button>
                                </div>
                                <button
                                    onClick={() => setShowMissionReport(false)}
                                    className="p-2 hover:brightness-110 rounded-full transition-colors"
                                >
                                    <Plus className="w-6 h-6 rotate-45" />
                                </button>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="flex-1 flex overflow-hidden">
                            {/* TOC Sidebar */}
                            <div className="w-64 bg-slate-50 border-r border-slate-200 p-6 overflow-y-auto hidden md:block">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Sommaire</h4>
                                <nav className="space-y-1">
                                    <TOCItem number="1" title="Synthèse de mission" />
                                    <TOCItem number="2" title="Méthodologie technique" />
                                    <TOCItem number="3" title="Constats et observations" />
                                    <TOCItem number="4" title="Recommandations" />
                                    <TOCItem number="5" title="Conclusion" />
                                </nav>
                            </div>

                            {/* Report Body */}
                            <div className="flex-1 bg-white p-4 sm:p-8 lg:p-12 overflow-y-auto">
                                <div className="max-w-3xl mx-auto space-y-12">
                                    <EditableMissionSection
                                        title="1. Synthèse de la mission"
                                        content={missionReport.summary}
                                        editMode={isEditMode}
                                        onChange={(val) => setMissionReport(prev => ({ ...prev, summary: val }))}
                                    />
                                    <EditableMissionSection
                                        title="2. Méthodologie et cadre technique"
                                        content={missionReport.technical}
                                        editMode={isEditMode}
                                        onChange={(val) => setMissionReport(prev => ({ ...prev, technical: val }))}
                                    />
                                    <EditableMissionSection
                                        title="3. Constats et observations majeures"
                                        content={missionReport.findings}
                                        editMode={isEditMode}
                                        onChange={(val) => setMissionReport(prev => ({ ...prev, findings: val }))}
                                    />
                                    <EditableMissionSection
                                        title="4. Recommandations stratégiques"
                                        content={missionReport.recommendations}
                                        editMode={isEditMode}
                                        onChange={(val) => setMissionReport(prev => ({ ...prev, recommendations: val }))}
                                    />
                                    <EditableMissionSection
                                        title="5. Conclusion générale"
                                        content={missionReport.conclusion}
                                        editMode={isEditMode}
                                        onChange={(val) => setMissionReport(prev => ({ ...prev, conclusion: val }))}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-between items-center">
                            <p className="text-xs text-slate-500">
                                Brouillon rédigé manuellement — aucune signature numérique n&apos;a été appliquée.
                            </p>
                            <div className="flex gap-3">
                                <button type="button" disabled data-bientot title="Fonction bientôt disponible" className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-100 transition-colors">
                                    Imprimer
                                </button>
                                <button disabled title="Export PDF non implémenté" className="px-6 py-2 bg-slate-200 text-slate-400 rounded-lg text-sm font-bold flex items-center gap-2 cursor-not-allowed">
                                    <Download className="w-4 h-4" />
                                    Télécharger Rapport PDF
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function EditableMissionSection({ title, content, editMode, onChange }: {
    title: string;
    content: string;
    editMode: boolean;
    onChange: (val: string) => void;
}) {
    return (
        <section className="space-y-4">
            <div className="flex justify-between items-center">
                <h4 className="text-lg font-bold text-slate-900 border-l-4 border-primary pl-4">{title}</h4>
            </div>
            {editMode ? (
                <textarea
                    value={content}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full min-h-[150px] p-4 bg-primary/30 border border-primary rounded-xl text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary text-slate-700"
                />
            ) : (
                <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {content}
                </div>
            )}
        </section>
    );
}

function MissionTypeButton({ icon: Icon, label, active, onClick }: any) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all",
                active
                    ? "bg-primary text-white shadow-lg shadow-primary/25"
                    : "bg-transparent text-slate-400 hover:bg-slate-800"
            )}
        >
            <Icon className="w-4 h-4" />
            {label}
        </button>
    );
}

function StatCard({ icon: Icon, label, value, trend, color }: {
    icon: any;
    label: string;
    value: string;
    trend?: string;
    color: "cyan" | "emerald" | "amber" | "indigo" | "rose";
}) {
    const colorClasses: Record<string, string> = {
        cyan: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
        emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
        amber: "text-amber-400 bg-amber-500/10 border-amber-500/20",
        indigo: "text-primary bg-primary/10 border-primary/20",
        rose: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    };

    return (
        <div className="apix-card">
            <div className="flex items-center gap-2 mb-2">
                <Icon className={cn("w-4 h-4", colorClasses[color].split(" ")[0])} />
                <span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span>
            </div>
            <div className="flex items-baseline gap-2">
                <p className="text-2xl font-bold text-white">{value}</p>
                {trend && (
                    <span className={cn(
                        "text-xs font-bold",
                        trend.includes("+") ? "text-emerald-400" : "text-rose-400"
                    )}>
                        {trend}
                    </span>
                )}
            </div>
        </div>
    );
}

function CostBreakdownBar({ label, value, color }: { label: string; value: number; color: string }) {
    return (
        <div>
            <div className="flex justify-between items-center mb-1">
                <span className="text-sm text-slate-300">{label}</span>
                <span className="text-sm font-bold text-white">{value}%</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className={cn("h-full rounded-full", color)} style={{ width: `${value}%` }} />
            </div>
        </div>
    );
}

function TOCItem({ number, title }: { number: string; title: string }) {
    return (
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 hover:bg-white hover:shadow-sm cursor-pointer transition-all">
            <span className="font-bold text-primary w-4">{number}.</span>
            <span>{title}</span>
        </div>
    );
}
