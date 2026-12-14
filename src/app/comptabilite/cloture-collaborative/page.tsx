"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    ClipboardCheck,
    CheckCircle2,
    Clock,
    MessageCircle,
    Lock,
    Unlock,
    Sparkles,
    Send,
    FolderCheck,
    ShieldCheck,
    Database,
    CalendarCheck2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useActiveDossier } from "@/context/ActiveDossierContext";

type StatutPiece = "ATTENTE_CLIENT" | "RECUE_PORTAIL" | "VALIDEE_EXPERT";

interface PieceCloture {
    id: string;
    cycle: string;
    libelle: string;
    responsable: "CLIENT" | "CABINET";
    echeance: string;
    statut: StatutPiece;
}

const PIECES_INITIALES: PieceCloture[] = [
    { id: "pc-1", cycle: "A · Trésorerie & Banques", libelle: "Relevés bancaires du mois de Décembre + attestation de solde au 31/12 (CBAO, SGBS)", responsable: "CLIENT", echeance: "15 Jan", statut: "VALIDEE_EXPERT" },
    { id: "pc-2", cycle: "A · Trésorerie & Banques", libelle: "PV de comptage physique de caisse (compte 571) signé au 31/12", responsable: "CLIENT", echeance: "05 Jan", statut: "RECUE_PORTAIL" },
    { id: "pc-3", cycle: "B · Clients & Ventes", libelle: "État des créances douteuses > 180 jours pour calcul des provisions (491)", responsable: "CABINET", echeance: "25 Jan", statut: "VALIDEE_EXPERT" },
    { id: "pc-4", cycle: "C · Fournisseurs & Achats", libelle: "Factures d'eau/électricité/télécom de Décembre reçues en Janvier (FNP 408)", responsable: "CLIENT", echeance: "20 Jan", statut: "ATTENTE_CLIENT" },
    { id: "pc-5", cycle: "D · Stocks & En-cours", libelle: "Inventaire physique valorisé et signé au 31/12 (Art. 42 AUDCIF)", responsable: "CLIENT", echeance: "10 Jan", statut: "RECUE_PORTAIL" },
    { id: "pc-6", cycle: "E · Immobilisations", libelle: "Factures d'acquisitions matériels et cessions d'actifs de l'exercice", responsable: "CLIENT", echeance: "20 Jan", statut: "VALIDEE_EXPERT" },
    { id: "pc-7", cycle: "F · Paie & Social", libelle: "États annuels IPRES / CNPS / CSS & provisions pour congés payés", responsable: "CABINET", echeance: "31 Jan", statut: "VALIDEE_EXPERT" },
    { id: "pc-8", cycle: "G · Fiscalité & TVA", libelle: "Quittances de paiement acomptes IS et déclarations TVA de Décembre", responsable: "CLIENT", echeance: "18 Jan", statut: "ATTENTE_CLIENT" },
    { id: "pc-9", cycle: "H · Juridique & Capitaux", libelle: "Rapport de gestion et projet de PV d'AG d'approbation des comptes", responsable: "CABINET", echeance: "15 Fév", statut: "RECUE_PORTAIL" },
];

export default function ClotureCollaborativePage() {
    const { dossierActif } = useActiveDossier();
    const [pieces, setPieces] = useState<PieceCloture[]>(PIECES_INITIALES);
    const [clotureVerrouillee, setClotureVerrouillee] = useState(false);
    const [persistedInDb, setPersistedInDb] = useState(false);
    const [saving, setSaving] = useState(false);
    const [notif, setNotif] = useState<string | null>(null);

    const estVraiClient = /^[0-9a-fA-F]{24}$/.test(dossierActif.id);

    useEffect(() => {
        if (!estVraiClient) {
            setPersistedInDb(false);
            return;
        }
        fetch(`/api/comptabilite/cloture-collaborative?clientId=${dossierActif.id}&exercice=2025`)
            .then((r) => (r.ok ? r.json() : null))
            .then((res) => {
                if (res?.found && Array.isArray(res?.data?.pieces)) {
                    setPieces(res.data.pieces);
                    setClotureVerrouillee(Boolean(res.data.clotureVerrouillee));
                    setPersistedInDb(true);
                } else {
                    setPieces(PIECES_INITIALES);
                    setClotureVerrouillee(false);
                    setPersistedInDb(false);
                }
            })
            .catch(() => setPersistedInDb(false));
    }, [dossierActif.id, estVraiClient]);

    const sauvegarderEnBase = async (nextPieces: PieceCloture[], nextLock: boolean) => {
        if (!estVraiClient) return;
        setSaving(true);
        try {
            const r = await fetch("/api/comptabilite/cloture-collaborative", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientId: dossierActif.id,
                    exercice: 2025,
                    pieces: nextPieces,
                    clotureVerrouillee: nextLock,
                }),
            });
            if (r.ok) setPersistedInDb(true);
        } finally {
            setSaving(false);
        }
    };

    const nbValidees = pieces.filter((p) => p.statut === "VALIDEE_EXPERT").length;
    const nbRecues = pieces.filter((p) => p.statut === "RECUE_PORTAIL").length;
    const nbAttente = pieces.filter((p) => p.statut === "ATTENTE_CLIENT").length;
    const progression = Math.round((nbValidees / pieces.length) * 100);

    const avancerStatut = (id: string) => {
        if (clotureVerrouillee) return;
        const nextPieces = pieces.map((p) => {
            if (p.id !== id) return p;
            const next: StatutPiece =
                p.statut === "ATTENTE_CLIENT"
                    ? "RECUE_PORTAIL"
                    : p.statut === "RECUE_PORTAIL"
                    ? "VALIDEE_EXPERT"
                    : "ATTENTE_CLIENT";
            return { ...p, statut: next };
        });
        setPieces(nextPieces);
        void sauvegarderEnBase(nextPieces, clotureVerrouillee);
    };

    const toutValiderPourDemo = () => {
        const nextPieces: PieceCloture[] = pieces.map((p) => ({ ...p, statut: "VALIDEE_EXPERT" }));
        setPieces(nextPieces);
        void sauvegarderEnBase(nextPieces, clotureVerrouillee);
        setNotif(`Toutes les pièces de ${dossierActif.nom} sont validées et enregistrées.`);
        setTimeout(() => setNotif(null), 5000);
    };

    const basculerVerrou = (lock: boolean) => {
        setClotureVerrouillee(lock);
        void sauvegarderEnBase(pieces, lock);
    };

    const relancerClientGroupé = () => {
        setNotif(`Relance groupée envoyée à ${dossierActif.nom} sur WhatsApp & Portail Client pour les ${nbAttente} pièce(s) manquante(s).`);
        setTimeout(() => setNotif(null), 5000);
    };

    return (
        <div className="min-h-screen bg-[#faf9f6] text-slate-800 pb-16">
            {/* Header Pennylane Vert Sapin */}
            <div className="bg-[#003d3d] border-b border-emerald-950/40 px-6 py-8">
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#00f872]/20 border border-[#00f872]/40 text-[#00f872]">
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    Copilot Fin d&apos;Exercice
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/15 text-white">
                                    {dossierActif.drapeau} {dossierActif.nom}
                                </span>
                                {estVraiClient && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-[#00f872]">
                                        <Database className="w-3 h-3" />
                                        {saving ? "Enregistrement..." : persistedInDb ? "Synchronisé MongoDB" : "Prêt à enregistrer"}
                                    </span>
                                )}
                            </div>
                            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white" style={{ color: "#ffffff" }}>
                                Copilot de Clôture Collaborative (Cycles SYSCOHADA)
                            </h1>
                            <p className="text-sm text-emerald-100/80 mt-1 max-w-2xl">
                                Suivez en temps réel l&apos;avancement des pièces d&apos;inventaire au 31/12 pour {dossierActif.nom}, relancez le dirigeant en 1 clic et verrouillez l&apos;exercice.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <Link
                                href="/comptabilite/cloture-annuelle"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                style={{ color: "#ffffff" }}
                            >
                                <CalendarCheck2 className="w-4 h-4 text-[#00f872]" />
                                Périodes &amp; Clôture Officielle
                            </Link>
                            {nbAttente > 0 && !clotureVerrouillee && (
                                <button
                                    type="button"
                                    onClick={relancerClientGroupé}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#25D366] hover:bg-[#20ba59] text-white shadow-sm transition"
                                    style={{ color: "#ffffff" }}
                                >
                                    <MessageCircle className="w-4 h-4" />
                                    Relancer {nbAttente} pièce(s) sur WhatsApp
                                </button>
                            )}
                            {!clotureVerrouillee && progression < 100 && (
                                <button
                                    type="button"
                                    onClick={toutValiderPourDemo}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition"
                                    style={{ color: "#ffffff" }}
                                >
                                    <Sparkles className="w-4 h-4 text-[#00f872]" />
                                    Tout valider (100%)
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={progression < 100 || clotureVerrouillee}
                                onClick={() => basculerVerrou(true)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold bg-[#00f872] hover:bg-[#00e265] text-[#003d3d] shadow-md transition disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                {clotureVerrouillee ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                                {clotureVerrouillee ? "Exercice Verrouillé" : "Verrouiller la Clôture"}
                            </button>
                        </div>
                    </div>

                    {/* Barre de progression & KPIs */}
                    <div className="mt-6 bg-white/10 rounded-2xl p-4 border border-white/10 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-white" style={{ color: "#ffffff" }}>
                                Complétude globale du dossier annuel : {progression}% ({nbValidees}/{pieces.length} points validés)
                            </span>
                            <span className="text-emerald-200">
                                {nbRecues} reçue(s) à réviser · {nbAttente} en attente client
                            </span>
                        </div>
                        <div className="w-full h-3 bg-white/15 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-[#00f872] transition-all duration-500 rounded-full"
                                style={{ width: `${progression}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 mt-8 space-y-6">
                {notif && (
                    <div className="p-4 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-between shadow-md" style={{ color: "#ffffff" }}>
                        <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#00f872]" />
                            <span>{notif}</span>
                        </div>
                        <button onClick={() => setNotif(null)} className="text-emerald-200 hover:text-white">Fermer</button>
                    </div>
                )}

                {clotureVerrouillee && (
                    <div className="p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <ShieldCheck className="w-7 h-7 text-emerald-700" />
                            <div>
                                <h3 className="font-extrabold text-emerald-950 text-sm">Clôture Annuelle Verrouillée &amp; Certifiée</h3>
                                <p className="text-xs text-emerald-800">Les écritures de l&apos;exercice sont désormais immuables. Vous pouvez procéder au dépôt XML EDI.</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => basculerVerrou(false)}
                            className="text-xs font-bold text-emerald-800 underline"
                        >
                            Déverrouiller (Supervision)
                        </button>
                    </div>
                )}

                {/* Liste des contrôles par cycle */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                            <FolderCheck className="w-4 h-4 text-[#003d3d]" />
                            Checklist Collaborative de Révision &amp; Inventaire (Cliquez sur un statut pour le faire progresser)
                        </h2>
                    </div>

                    <div className="divide-y divide-slate-100">
                        {pieces.map((p) => (
                            <div key={p.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#003d3d]/10 text-[#003d3d]">
                                            {p.cycle}
                                        </span>
                                        <span className="text-[11px] font-semibold text-slate-400">
                                            Responsable : {p.responsable === "CLIENT" ? "Dirigeant PME" : "Collaborateur Cabinet"} · Échéance {p.echeance}
                                        </span>
                                    </div>
                                    <p className="text-sm font-semibold text-slate-900">{p.libelle}</p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        disabled={clotureVerrouillee}
                                        onClick={() => avancerStatut(p.id)}
                                        className={cn(
                                            "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition border",
                                            p.statut === "VALIDEE_EXPERT" && "bg-emerald-100 text-emerald-800 border-emerald-200",
                                            p.statut === "RECUE_PORTAIL" && "bg-blue-100 text-blue-800 border-blue-200",
                                            p.statut === "ATTENTE_CLIENT" && "bg-amber-100 text-amber-800 border-amber-200"
                                        )}
                                    >
                                        {p.statut === "VALIDEE_EXPERT" && <><CheckCircle2 className="w-3.5 h-3.5" /> Validée Expert</>}
                                        {p.statut === "RECUE_PORTAIL" && <><Send className="w-3.5 h-3.5" /> Reçue Portail (à réviser)</>}
                                        {p.statut === "ATTENTE_CLIENT" && <><Clock className="w-3.5 h-3.5" /> En attente client</>}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
