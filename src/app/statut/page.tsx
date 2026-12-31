"use client";

import { useEffect, useState } from "react";
import { LoadingState } from "@/components/ui/LoadingState";

type Ev = { id: string; titre: string; message: string; type: string; statutIncident: string | null; debut: string; fin: string | null; suivi: { date: string; texte: string; statut?: string }[] | null };
type D = { etat: "operationnel" | "incident" | "maintenance"; sondes?: { baseDeDonnees: "ok" | "lent" | "panne"; latenceMs: number | null; verifieLe: string }; maintenance: { message: string; fin: string | null } | null; historique: Ev[] };
const ETAT = { operationnel: ["Tous les services fonctionnent normalement", "bg-emerald-600"], incident: ["Incident en cours", "bg-amber-500"], maintenance: ["Maintenance en cours", "bg-blue-600"] } as const;
const STATUT: Record<string, string> = { EN_COURS: "en cours", SURVEILLANCE: "sous surveillance", RESOLU: "résolu" };

export default function StatutPage() {
  const [d, setD] = useState<D | null>(null);
  useEffect(() => { fetch("/api/statut").then((r) => r.json()).then(setD).catch(() => undefined); }, []);
  const dt = (s: string) => new Date(s).toLocaleString("fr-FR");
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-2xl font-bold">État du service Cabinet 360</h1>
      {!d ? <LoadingState /> : <>
        <div className={`rounded-xl p-5 text-lg font-semibold text-white ${ETAT[d.etat][1]}`}>{ETAT[d.etat][0]}</div>
        {d.sondes && <p className="text-sm text-slate-600">Vérification en direct : application en ligne · base de données {d.sondes.baseDeDonnees === "ok" ? "opérationnelle" : d.sondes.baseDeDonnees === "lent" ? "lente" : "injoignable"}{d.sondes.latenceMs !== null ? ` (${d.sondes.latenceMs} ms)` : ""} · {dt(d.sondes.verifieLe)}</p>}
        {d.maintenance && <p className="rounded bg-blue-50 p-3">{d.maintenance.message || "Opération de maintenance : l'application est momentanément en lecture seule."}{d.maintenance.fin ? ` Fin prévue : ${dt(d.maintenance.fin)}.` : ""}</p>}
        <section className="space-y-3">
          <h2 className="font-semibold">30 derniers jours</h2>
          {d.historique.length === 0 && <p className="text-slate-500">Aucun incident ni maintenance signalé.</p>}
          {d.historique.map((e) => <article key={e.id} className="rounded border p-4">
            <div className="font-semibold">{e.titre} <span className="text-sm font-normal text-slate-500">— {e.type === "INCIDENT" ? `incident ${STATUT[e.statutIncident ?? ""] ?? ""}` : "maintenance"}</span></div>
            <div className="text-xs text-slate-500">{dt(e.debut)}{e.fin ? ` → ${dt(e.fin)}` : ""}</div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{e.message}</p>
            {e.suivi?.length ? <ul className="mt-2 space-y-1 border-l-2 pl-3 text-sm">{e.suivi.map((s, i) => <li key={i}><span className="text-xs text-slate-500">{dt(s.date)}</span> — {s.texte}</li>)}</ul> : null}
          </article>)}
        </section>
      </>}
    </main>
  );
}
