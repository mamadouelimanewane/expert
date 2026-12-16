"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldAlert, ShieldCheck, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlerteFiscale } from "@/lib/fiscalite/sentinelle";

type Dossier = { clientId: string; nom: string; regime: string; score: number; alertes: AlerteFiscale[] };

const COULEUR: Record<AlerteFiscale["gravite"], string> = {
    CRITIQUE: "border-red-300 bg-red-50 text-red-900",
    ELEVEE: "border-amber-300 bg-amber-50 text-amber-900",
    MOYENNE: "border-sky-200 bg-sky-50 text-sky-900",
};
const LIBELLE: Record<AlerteFiscale["gravite"], string> = { CRITIQUE: "Critique", ELEVEE: "Élevée", MOYENNE: "À surveiller" };

export default function SentinelleFiscalePage() {
    const [donnees, setDonnees] = useState<{ dossiersAnalyses: number; dossiers: Dossier[] } | null>(null);
    const [chargement, setChargement] = useState(false);

    const analyser = () => {
        setChargement(true);
        fetch("/api/fiscalite/sentinelle").then((r) => r.json()).then(setDonnees).catch(() => setDonnees({ dossiersAnalyses: 0, dossiers: [] })).finally(() => setChargement(false));
    };
    useEffect(analyser, []);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="page-title">Sentinelle fiscale</h2>
                    <p className="page-subtitle">Ce qu&apos;un contrôle relèverait dans vos dossiers — repéré avant lui : déclarations en retard, seuil de la CGU, ventes sans TVA, encaissements mobile money non comptabilisés, charges sans pièce.</p>
                </div>
                <button onClick={analyser} disabled={chargement} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50">
                    {chargement ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Relancer l&apos;analyse
                </button>
            </div>

            {!donnees ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Analyse du portefeuille…</div>
            ) : donnees.dossiers.length === 0 ? (
                <div className="apix-card p-8 text-center">
                    <ShieldCheck className="mx-auto h-8 w-8 text-emerald-600" />
                    <p className="mt-2 font-semibold">Aucun signal sur {donnees.dossiersAnalyses} dossier(s) analysé(s).</p>
                    <p className="text-sm text-muted-foreground">L&apos;analyse porte sur les écritures, relevés et déclarations enregistrés dans Cabinet 360.</p>
                </div>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">{donnees.dossiers.length} dossier(s) avec au moins un signal, sur {donnees.dossiersAnalyses} analysé(s). Signaux à examiner : ils ne valent pas avis fiscal.</p>
                    <div className="space-y-4">
                        {donnees.dossiers.map((d) => (
                            <div key={d.clientId} className="apix-card p-5">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <ShieldAlert className={cn("h-5 w-5", d.score >= 40 ? "text-red-600" : d.score >= 20 ? "text-amber-600" : "text-sky-600")} />
                                        <span className="font-bold">{d.nom}</span>
                                        <span className="text-xs text-muted-foreground">{d.regime.replace("_", " ").toLowerCase()}</span>
                                    </div>
                                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold">Risque {d.score}/100</span>
                                </div>
                                <ul className="mt-3 space-y-2">
                                    {d.alertes.map((a, i) => (
                                        <li key={i} className={cn("rounded-lg border p-3 text-sm", COULEUR[a.gravite])}>
                                            <div className="font-semibold">{LIBELLE[a.gravite]} — {a.titre}</div>
                                            <div className="mt-0.5">{a.constat}</div>
                                            <div className="mt-1 font-medium">→ {a.action}</div>
                                            {a.reference && <div className="mt-1 text-xs opacity-75">{a.reference}</div>}
                                            {a.code === "COMPTE_ATTENTE_ANCIEN" && <Link href="/comptabilite/pieces-a-reclamer" className="mt-1 inline-block text-xs font-semibold underline">Ouvrir les pièces à réclamer</Link>}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
