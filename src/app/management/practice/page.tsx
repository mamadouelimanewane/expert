"use client";
import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import {
    AlertCircle,
    ArrowDownRight,
    ArrowUpRight,
    CalendarClock,
    LayoutDashboard,
    Target,
    Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// Pilotage du cabinet.
//
// Cette page affichait quatre indicateurs figés (CA « 45M FCFA », marge
// « 32% », taux de charge « 85% »), quatre dossiers fictifs dans le tableau de
// rentabilité, une charge d'équipe par rôle générique inventée (95/80/45/60 %)
// et une alerte de surcharge nommant une mission « Inventaire Stock » qui
// n'existe pas.
//
// Elle combine désormais /api/dashboard/executive (chiffre d'affaires,
// recouvrement, missions actives, alertes réelles, charge par collaborateur)
// et /api/missions/boni-mali (rentabilité par mission, déjà détaillée dans
// /missions/boni-mali).
// ─────────────────────────────────────────────────────────────────────────────

type Executive = {
    kpis: {
        recouvrement: number;
        caMois: number;
        croissance: number;
        missionsActives: number;
        alertes: number;
    };
    alertes: { id: string; text: string; type: string }[];
    collaborateurs: { id: string; name: string; hours: number; ca: number }[];
};

type MissionBoniMali = {
    missionId: string;
    titre: string;
    client: string;
    budgetHonoraires: number;
    tauxBoniMali: number | null;
    statut: "BONI" | "MALI" | "EQUILIBRE" | "INDETERMINE";
};

type SyntheseBoniMali = {
    budgetHonorairesTotal: number;
    boniMaliTotal: number;
    nbEvaluees: number;
};
type QueueItem = { id: string; category: string; status: string; title: string; detail: string; href: string; dueAt: string | null; priority: number };

const fcfa = (n: number) => Math.round(n).toLocaleString("fr-FR");

export default function PracticeManagementPage() {
    const [executive, setExecutive] = useState<Executive | null>(null);
    const [missions, setMissions] = useState<MissionBoniMali[]>([]);
    const [synthese, setSynthese] = useState<SyntheseBoniMali | null>(null);
    const [queue, setQueue] = useState<QueueItem[] | null>(null);
    const [queueError, setQueueError] = useState<string | null>(null);
    const [queueTruncated, setQueueTruncated] = useState(false);
    const [queueAsOf, setQueueAsOf] = useState<string | null>(null);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState<string | null>(null);

    const charger = useCallback(async () => {
        setChargement(true);
        setErreur(null);
        try {
            const [rExec, rBoni, rQueue] = await Promise.all([
                fetch("/api/dashboard/executive"),
                fetch("/api/missions/boni-mali"),
                fetch("/api/management/practice/queue"),
            ]);
            if (!rExec.ok || !rBoni.ok) throw new Error(`Réponses ${rExec.status} / ${rBoni.status}`);

            const [dExec, dBoni] = await Promise.all([rExec.json(), rBoni.json()]);
            setExecutive(dExec);
            setMissions((dBoni.missions ?? []).slice(0, 6));
            setSynthese(dBoni.synthese ?? null);
            if (rQueue.ok) {
                const dQueue = await rQueue.json();
                setQueueError(null);
                setQueue(dQueue.items ?? []);
                setQueueTruncated(Boolean(dQueue.truncated));
                setQueueAsOf(dQueue.asOf ?? null);
            } else {
                setQueue([]);
                setQueueError("La file des priorités est momentanément indisponible.");
            }
        } catch (e) {
            console.error("Chargement du pilotage cabinet :", e);
            setErreur("Impossible de charger les indicateurs du cabinet.");
        } finally {
            setChargement(false);
        }
    }, []);

    useEffect(() => {
        charger();
    }, [charger]);

    // Marge moyenne pondérée par les honoraires, calculée sur les missions
    // dont le boni/mali a pu être établi — pas une moyenne des taux unitaires.
    const margeMoyenne =
        synthese && synthese.budgetHonorairesTotal > 0
            ? Math.round((synthese.boniMaliTotal / synthese.budgetHonorairesTotal) * 1000) / 10
            : null;

    const premiereAlerte = executive?.alertes[0] ?? null;
    const equipeParCharge = [...(executive?.collaborateurs ?? [])].sort((a, b) => b.hours - a.hours);

    return (
        <div className="space-y-8">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-primary rounded-2xl shadow-xl shadow-primary/30">
                    <LayoutDashboard className="w-7 h-7 text-white" />
                </div>
                <div>
                    <h2 className="page-title">
                        Pilotage du cabinet
                    </h2>
                    <p className="page-subtitle">
                        Chiffre d&apos;affaires, rentabilité et charge de l&apos;équipe.
                    </p>
                </div>
            </div>

            {erreur && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
                    {erreur}
                </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <MetricCard
                    label="Chiffre d'affaires du mois"
                    value={executive ? `${Math.round(executive.kpis.caMois).toLocaleString("fr-FR")} FCFA` : "—"}
                    trend={executive ? `${executive.kpis.croissance >= 0 ? "+" : ""}${executive.kpis.croissance}%` : null}
                    trendUp={(executive?.kpis.croissance ?? 0) >= 0}
                    color="text-primary"
                />
                <MetricCard
                    label="Marge moyenne pondérée"
                    value={margeMoyenne !== null ? `${margeMoyenne >= 0 ? "+" : ""}${margeMoyenne}%` : "Indéterminée"}
                    color="text-amber-400"
                />
                <MetricCard
                    label="Taux de recouvrement"
                    value={executive ? `${executive.kpis.recouvrement}%` : "—"}
                    color="text-emerald-400"
                />
                <MetricCard
                    label="Missions actives"
                    value={executive ? String(executive.kpis.missionsActives) : "—"}
                    color="text-sky-400"
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Rentabilité par mission */}
                <div className="lg:col-span-2 apix-card">
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-xl font-bold text-white flex items-center gap-3">
                            <Target className="w-5 h-5 text-primary" />
                            Rentabilité par mission (boni/mali)
                        </h3>
                        <Link
                            href="/missions/boni-mali"
                            className="text-xs font-bold text-primary hover:text-white transition-colors"
                        >
                            Voir tout
                        </Link>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left apix-table">
                            <thead className="text-[10px] font-black uppercase tracking-widest text-slate-500 border-b border-white/5">
                                <tr>
                                    <th className="pb-4 pl-4">Client / mission</th>
                                    <th className="pb-4">Honoraires</th>
                                    <th className="pb-4">Rentabilité</th>
                                    <th className="pb-4 pr-4">Statut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {chargement ? (
                                    <tr>
                                        <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                                            Chargement…
                                        </td>
                                    </tr>
                                ) : missions.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                                            Aucune mission budgétée.
                                        </td>
                                    </tr>
                                ) : (
                                    missions.map((m) => (
                                        <tr key={m.missionId} className="group hover:bg-white/[0.02] transition-colors">
                                            <td className="py-4 pl-4">
                                                <div className="font-bold text-white">{m.client}</div>
                                                <div className="text-xs text-slate-500">{m.titre}</div>
                                            </td>
                                            <td className="py-4 font-mono font-bold text-slate-300">
                                                {fcfa(m.budgetHonoraires)}
                                            </td>
                                            <td className="py-4">
                                                {m.tauxBoniMali === null ? (
                                                    <span className="text-xs font-bold text-slate-500 uppercase">
                                                        Indéterminée
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={cn(
                                                            "text-xs font-bold",
                                                            m.tauxBoniMali >= 0 ? "text-emerald-400" : "text-rose-400"
                                                        )}
                                                    >
                                                        {m.tauxBoniMali >= 0 ? "+" : ""}
                                                        {m.tauxBoniMali.toFixed(1)}%
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-4 pr-4">
                                                <span
                                                    className={cn(
                                                        "px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest",
                                                        m.statut === "BONI"
                                                            ? "bg-emerald-500/10 text-emerald-400"
                                                            : m.statut === "MALI"
                                                              ? "bg-rose-500/10 text-rose-400"
                                                              : "bg-slate-800 text-slate-400"
                                                    )}
                                                >
                                                    {m.statut}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Charge d'équipe */}
                <div className="apix-card">
                    <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-3">
                        <Users className="w-5 h-5 text-sky-400" />
                        Charge de l&apos;équipe
                    </h3>

                    {equipeParCharge.length === 0 ? (
                        <p className="text-sm text-slate-500">Aucun collaborateur avec des missions assignées.</p>
                    ) : (
                        <div className="space-y-5">
                            {equipeParCharge.slice(0, 6).map((c) => {
                                const maxHeures = Math.max(...equipeParCharge.map((x) => x.hours), 1);
                                return (
                                    <div key={c.id} className="space-y-2">
                                        <div className="flex justify-between text-xs font-bold">
                                            <span className="text-slate-300">{c.name}</span>
                                            <span className="text-white">{Math.round(c.hours)} h</span>
                                        </div>
                                        <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-sky-500 rounded-full"
                                                style={{ width: `${Math.round((c.hours / maxHeures) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {premiereAlerte && (
                        <div className="mt-8 p-4 bg-sky-500/10 rounded-2xl border border-sky-500/20 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-sky-400 shrink-0" />
                            <div>
                                <p className="text-xs font-bold text-white mb-1">
                                    {executive?.kpis.alertes} alerte{(executive?.kpis.alertes ?? 0) > 1 ? "s" : ""}{" "}
                                    en cours
                                </p>
                                <p className="text-[10px] text-sky-200 leading-relaxed">{premiereAlerte.text}</p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <section className="apix-card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h3 className="flex items-center gap-2 text-xl font-bold text-white"><CalendarClock className="h-5 w-5 text-amber-400" />Priorités de production</h3>
                        <p className="mt-1 text-xs text-slate-400">Tâches, obligations à échéance proche, demandes clients, écritures, revues et clôtures ouverts selon les droits de votre profil.</p>
                    </div>
                    <div className="flex items-center gap-3">{queueAsOf && <span className="text-[11px] text-slate-500">Mis à jour {new Date(queueAsOf).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>}<Link href="/inbox" className="text-xs font-bold text-primary hover:underline">Boîte de réception →</Link></div>
                </div>
                {queueError ? <p role="alert" className="py-4 text-sm text-rose-300">{queueError}</p> : queue === null ? <p className="py-4 text-sm text-slate-400">Chargement des priorités…</p> : queue.length === 0 ? <p className="py-4 text-sm text-slate-400">Aucune priorité ouverte dans les catégories actuellement suivies.</p> : <ul className="divide-y divide-white/5">
                    {queue.slice(0, 20).map((item) => <li key={`${item.category}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0"><p className="text-[10px] font-black uppercase tracking-wider text-amber-300">{item.category} · {item.status}</p><p className="mt-1 truncate text-sm font-semibold text-white">{item.title}</p><p className="mt-0.5 truncate text-xs text-slate-400">{item.detail}</p></div>
                        <div className="flex shrink-0 items-center gap-3">{item.dueAt && <span className={`text-xs ${new Date(item.dueAt) < new Date() ? "font-bold text-rose-300" : "text-slate-400"}`}>{new Date(item.dueAt).toLocaleDateString("fr-FR")}</span>}<Link href={item.href} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-white/5">Ouvrir →</Link></div>
                    </li>)}
                </ul>}
                {queueTruncated && <p className="text-[11px] text-slate-500">Affichage des 20 premières priorités. Ouvrez la boîte de réception pour consulter les autres éléments.</p>}
            </section>
        </div>
    );
}

function MetricCard({
    label,
    value,
    trend,
    trendUp,
    color,
}: {
    label: string;
    value: string;
    trend?: string | null;
    trendUp?: boolean;
    color: string;
}) {
    return (
        <div className="apix-card">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">{label}</p>
            <div className="flex justify-between items-end">
                <h3 className={cn("text-2xl font-black", color)}>{value}</h3>
                {trend && (
                    <div
                        className={cn(
                            "text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1",
                            trendUp ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                        )}
                    >
                        {trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {trend}
                    </div>
                )}
            </div>
        </div>
    );
}
