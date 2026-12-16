"use client";

import { useState } from "react";
import DonneesDemo from "@/components/layout/DonneesDemo";
import {
    Zap,
    Download,
    Share2,
    Send,
    MessageCircle,
    Mail,
    CheckCircle2,
    RefreshCw,
    Clock,
    FileText,
    Building,
    AlertCircle,
    ArrowUpRight,
    ExternalLink,
    Filter
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Connecteur {
    id: string;
    nom: string;
    pays: string;
    drapeau: string;
    categorie: "Énergie" | "Télécom" | "Eau" | "Carburant";
    statut: "CONNECTE" | "SYNCHRO_EN_COURS" | "A_CONFIGURER";
    derniereSynchro: string;
    facturesRecuperees: number;
    logoColor: string;
}

interface PieceManquante {
    id: string;
    client: string;
    date: string;
    montant: number;
    compte: string;
    libelleBancaire: string;
    statutRelance: "NON_RELANCE" | "ENVOYE_WHATSAPP" | "ENVOYE_EMAIL" | "RECUE";
}

export default function ConnecteursFacturesPage() {
    const [connecteurs, setConnecteurs] = useState<Connecteur[]>([
        { id: "c-1", nom: "Senelec Entreprises", pays: "Sénégal", drapeau: "🇸🇳", categorie: "Énergie", statut: "CONNECTE", derniereSynchro: "Aujourd'hui à 08:30", facturesRecuperees: 14, logoColor: "bg-amber-600" },
        { id: "c-2", nom: "Sonatel / Orange Business", pays: "Sénégal", drapeau: "🇸🇳", categorie: "Télécom", statut: "CONNECTE", derniereSynchro: "Hier à 19:15", facturesRecuperees: 28, logoColor: "bg-orange-500" },
        { id: "c-3", nom: "CIE (Compagnie Ivoirienne d'Électricité)", pays: "Côte d'Ivoire", drapeau: "🇨🇮", categorie: "Énergie", statut: "CONNECTE", derniereSynchro: "Le 28/03/2026", facturesRecuperees: 9, logoColor: "bg-emerald-600" },
        { id: "c-4", nom: "Orange Côte d'Ivoire B2B", pays: "Côte d'Ivoire", drapeau: "🇨🇮", categorie: "Télécom", statut: "A_CONFIGURER", derniereSynchro: "Jamais", facturesRecuperees: 0, logoColor: "bg-orange-600" },
        { id: "c-5", nom: "EDM (Énergie du Mali)", pays: "Mali", drapeau: "🇲🇱", categorie: "Énergie", statut: "A_CONFIGURER", derniereSynchro: "Jamais", facturesRecuperees: 0, logoColor: "bg-blue-600" },
        { id: "c-6", nom: "TotalEnergies Pro Card", pays: "Régional UEMOA", drapeau: "🌍", categorie: "Carburant", statut: "CONNECTE", derniereSynchro: "Aujourd'hui à 04:00", facturesRecuperees: 42, logoColor: "bg-red-600" },
    ]);

    const [piecesManquantes, setPiecesManquantes] = useState<PieceManquante[]>([
        { id: "p-1", client: "Sahel Construction SA", date: "2026-03-22", montant: 2450000, compte: "401100", libelleBancaire: "VIR SEPA MATERIELS CIMENTERIE DAKAR", statutRelance: "NON_RELANCE" },
        { id: "p-2", client: "Société Ivoirienne de Banque (SIB)", date: "2026-03-20", montant: 890000, compte: "632400", libelleBancaire: "PRLV HONO CONSEIL STRATEGIQUE", statutRelance: "ENVOYE_EMAIL" },
        { id: "p-3", client: "Dakar Transit Logistique", date: "2026-03-18", montant: 450000, compte: "605100", libelleBancaire: "FACTURE COMPTEUR EAU ZONE PORTUAIRE", statutRelance: "ENVOYE_WHATSAPP" },
        { id: "p-4", client: "Comptoir Cacao Abidjan", date: "2026-03-15", montant: 1350000, compte: "622100", libelleBancaire: "VIR LOYER ENTREPOT TREICHVILLE", statutRelance: "NON_RELANCE" },
    ]);

    const [notification, setNotification] = useState<string | null>(null);

    const relancerWhatsApp = (id: string, client: string, montant: number) => {
        setPiecesManquantes((prev) =>
            prev.map((p) => (p.id === id ? { ...p, statutRelance: "ENVOYE_WHATSAPP" } : p))
        );
        const msg = `Demande WhatsApp 1-clic envoyée au DAF de ${client} pour le justificatif de ${montant.toLocaleString("fr-FR")} F CFA avec lien de téléversement sécurisé.`;
        setNotification(msg);
        setTimeout(() => setNotification(null), 5000);
    };

    const relancerEmail = (id: string, client: string) => {
        setPiecesManquantes((prev) =>
            prev.map((p) => (p.id === id ? { ...p, statutRelance: "ENVOYE_EMAIL" } : p))
        );
        const msg = `Email de relance avec lien portail transmis à ${client}.`;
        setNotification(msg);
        setTimeout(() => setNotification(null), 5000);
    };

    const synchroniserTous = () => {
        setConnecteurs((prev) =>
            prev.map((c) =>
                c.statut === "CONNECTE" ? { ...c, facturesRecuperees: c.facturesRecuperees + 2, derniereSynchro: "À l'instant" } : c
            )
        );
        setNotification("Synchronisation terminée : 6 nouvelles factures récupérées et intégrées dans le Sas d'imputation.");
        setTimeout(() => setNotification(null), 4000);
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            <DonneesDemo module="Connecteurs de factures" precision="Aucun portail opérateur (Senelec, Sonatel, CIE…) n’est encore connecté : les connecteurs et compteurs affichés illustrent le fonctionnement prévu." />
            {/* Header Pennylane Vert Sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <Zap className="w-3.5 h-3.5" />
                                    Collecte Zéro Friction
                                </span>
                                <span className="text-xs text-emerald-200/80">Pilier 1 · Fournisseurs & Pièces Justificatives</span>
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Connecteurs Utilitaires Africains & Demande 1-Clic
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Aspiration automatique des factures Senelec, Sonatel, CIE, TotalEnergies et relance automatisée des pièces manquantes par WhatsApp et Portail Client.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={synchroniserTous}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-sm transition-all transform active:scale-95"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Synchroniser les connecteurs
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Notification flottante */}
            {notification && (
                <div className="max-w-7xl mx-auto px-6 mt-4">
                    <div className="p-4 rounded-xl bg-emerald-600 text-white font-medium text-xs flex items-center justify-between shadow-lg">
                        <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#00f872]" />
                            <span>{notification}</span>
                        </div>
                        <button onClick={() => setNotification(null)} className="text-emerald-200 hover:text-white text-xs font-bold">
                            Fermer
                        </button>
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
                {/* Section Connecteurs Utilitaires */}
                <div>
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Connecteurs Factures Actifs (UEMOA / CEMAC)</h2>
                            <p className="text-xs text-slate-500">Collecte automatique des factures électroniques dès leur publication.</p>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                            4 connecteurs actifs · 93 factures ce mois
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {connecteurs.map((c) => (
                            <div key={c.id} className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className={cn("w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold text-xs shadow-xs", c.logoColor)}>
                                                {c.drapeau}
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-sm text-slate-900">{c.nom}</h3>
                                                <span className="text-[11px] text-slate-400">{c.pays} · {c.categorie}</span>
                                            </div>
                                        </div>
                                        {c.statut === "CONNECTE" ? (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                Actif
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200/60">
                                                À configurer
                                            </span>
                                        )}
                                    </div>
                                    <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 mb-4">
                                        <div className="flex justify-between text-slate-500">
                                            <span>Factures aspirées :</span>
                                            <span className="font-bold text-slate-800">{c.facturesRecuperees}</span>
                                        </div>
                                        <div className="flex justify-between text-slate-500">
                                            <span>Dernière relève :</span>
                                            <span className="text-slate-700">{c.derniereSynchro}</span>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => alert(`Connecteur ${c.nom} : configuration et gestion des identifiants API entreprise.`)}
                                    className="w-full py-2 text-xs font-bold text-[#003d3d] hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl transition-colors flex items-center justify-center gap-1.5"
                                >
                                    Gérer les accès
                                    <ExternalLink className="w-3 h-3 text-slate-400" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Section Pièces Manquantes & Relances 1-Clic */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <FileText className="w-4 h-4 text-[#003d3d]" />
                                Écritures Bancaires Sans Pièce Justificative (Relance 1-Clic)
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Envoyez un lien de téléversement sécurisé directement sur le WhatsApp ou l'Email du dirigeant.
                            </p>
                        </div>
                        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/60">
                            4 pièces en attente d'imputation
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 text-slate-500 font-semibold border-b border-slate-100">
                                <tr>
                                    <th className="px-4 py-3">Client</th>
                                    <th className="px-4 py-3">Date débit</th>
                                    <th className="px-4 py-3">Libellé Bancaire</th>
                                    <th className="px-4 py-3 text-right">Montant</th>
                                    <th className="px-4 py-3 text-center">Statut Relance</th>
                                    <th className="px-4 py-3 text-right">Action 1-Clic</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {piecesManquantes.map((p) => (
                                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                                            {p.client}
                                        </td>
                                        <td className="px-4 py-3.5 text-slate-500 font-mono whitespace-nowrap">
                                            {p.date}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="font-semibold text-slate-800 max-w-sm truncate">{p.libelleBancaire}</div>
                                            <div className="text-[11px] text-slate-400">Compte suggéré : {p.compte}</div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                            {p.montant.toLocaleString("fr-FR")} F CFA
                                        </td>
                                        <td className="px-4 py-3.5 text-center">
                                            {p.statutRelance === "NON_RELANCE" && (
                                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                                                    Non relancé
                                                </span>
                                            )}
                                            {p.statutRelance === "ENVOYE_WHATSAPP" && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                                                    <MessageCircle className="w-3 h-3 text-emerald-600" />
                                                    Lien WhatsApp envoyé
                                                </span>
                                            )}
                                            {p.statutRelance === "ENVOYE_EMAIL" && (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800">
                                                    <Mail className="w-3 h-3 text-blue-600" />
                                                    Email transmis
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2">
                                                <button
                                                    onClick={() => relancerWhatsApp(p.id, p.client, p.montant)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#25D366] hover:bg-[#20ba59] text-white shadow-2xs transition-transform active:scale-95"
                                                    title="Relancer sur WhatsApp avec lien sécurisé"
                                                >
                                                    <MessageCircle className="w-3.5 h-3.5" />
                                                    WhatsApp
                                                </button>
                                                <button
                                                    onClick={() => relancerEmail(p.id, p.client)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                                    title="Envoyer une relance par email"
                                                >
                                                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                                                    Email
                                                </button>
                                            </div>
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
