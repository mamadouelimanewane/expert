"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Lightbulb, Plus, CheckCircle2 } from "lucide-react";
import { toast } from "@/lib/toast";
import type { Opportunite } from "@/lib/portefeuille/detecteur-missions";

type Dossier = { clientId: string; nom: string; opportunites: Opportunite[] };

const PRIORITE: Record<number, string> = { 1: "Prioritaire", 2: "À proposer", 3: "À formaliser" };

export default function OpportunitesPage() {
    const [donnees, setDonnees] = useState<{ dossiersAnalyses: number; dossiers: Dossier[] } | null>(null);
    const [creation, setCreation] = useState<string | null>(null);
    const [creees, setCreees] = useState<Record<string, string>>({});

    const charger = useCallback(() => {
        fetch("/api/portefeuille/opportunites").then((r) => r.json()).then(setDonnees).catch(() => setDonnees({ dossiersAnalyses: 0, dossiers: [] }));
    }, []);
    useEffect(() => { charger(); }, [charger]);

    const creer = async (d: Dossier, o: Opportunite) => {
        const cle = `${d.clientId}:${o.code}`;
        setCreation(cle);
        try {
            const r = await fetch("/api/portefeuille/opportunites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: d.clientId, code: o.code }) });
            const j = await r.json();
            if (!r.ok) { toast.error(j.error || "Création impossible"); return; }
            setCreees((c) => ({ ...c, [cle]: j.missionId }));
            toast.success("Mission créée en brouillon");
        } finally { setCreation(null); }
    };

    const total = donnees?.dossiers.reduce((s, d) => s + d.opportunites.length, 0) ?? 0;

    return (
        <div className="space-y-6">
            <div>
                <h2 className="page-title">Opportunités de missions</h2>
                <p className="page-subtitle">Les données que vous tenez déjà révèlent des besoins que vos clients n&apos;ont pas encore exprimés : chaque opportunité cite les chiffres qui la justifient et l&apos;argument à leur présenter.</p>
            </div>

            {!donnees ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Analyse du portefeuille…</div>
            ) : donnees.dossiers.length === 0 ? (
                <div className="apix-card p-8 text-center">
                    <Lightbulb className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 font-semibold">Aucune opportunité détectée sur {donnees.dossiersAnalyses} dossier(s).</p>
                    <p className="text-sm text-muted-foreground">Elles apparaissent à mesure que les écritures, relevés mobile money et déclarations sont tenus dans Cabinet 360.</p>
                </div>
            ) : (
                <>
                    <p className="text-sm text-muted-foreground">{total} opportunité(s) chez {donnees.dossiers.length} client(s), sur {donnees.dossiersAnalyses} analysé(s).</p>
                    <div className="space-y-4">
                        {donnees.dossiers.map((d) => (
                            <div key={d.clientId} className="apix-card p-5">
                                <div className="font-bold">{d.nom}</div>
                                <ul className="mt-3 space-y-3">
                                    {d.opportunites.map((o) => {
                                        const cle = `${d.clientId}:${o.code}`;
                                        return (
                                            <li key={o.code} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-3">
                                                <div className="min-w-0 flex-1 text-sm">
                                                    <div className="font-semibold">{o.titre} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-bold uppercase">{PRIORITE[o.priorite]}</span></div>
                                                    <div className="mt-0.5 text-muted-foreground">{o.pourquoi}</div>
                                                    <div className="mt-1">Argument client : {o.argument}</div>
                                                </div>
                                                {creees[cle] ? (
                                                    <Link href={`/missions/${creees[cle]}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" />Mission créée</Link>
                                                ) : (
                                                    <button disabled={creation === cle} onClick={() => creer(d, o)} className="apix-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50">
                                                        {creation === cle ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Créer la mission
                                                    </button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
