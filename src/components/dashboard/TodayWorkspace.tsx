"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ClipboardList, RefreshCw } from "lucide-react";

type Item = { id: string; category: string; title: string; detail: string; href: string; priority: number };
const categories: Record<string, string> = {
  NOTIFICATION: "Notification", TASK: "Tâche", MISSION_REVIEW: "Révision",
  AUDIT_REVIEW: "Audit", AUDIT_SAMPLE: "Audit", ACCOUNTING_VALIDATION: "Comptabilité",
  DOCUMENT_REVIEW: "Document", CLIENT_REQUEST: "Demande client", OVERDUE_INVOICE: "Facturation",
};

export function TodayWorkspace() {
  const [items, setItems] = useState<Item[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [filter, setFilter] = useState<"all" | "priority">("all");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    fetch("/api/inbox", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Chargement indisponible");
        const data = await response.json();
        if (!Array.isArray(data.items)) throw new Error("Réponse invalide");
        setItems(data.items);
        setStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [revision]);
  const priority = items.filter((item) => item.priority >= 4);
  const displayed = filter === "priority" ? priority : items;
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6" aria-labelledby="today-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Poste de travail</p>
          <h2 id="today-title" className="mt-1 text-xl font-bold text-foreground">À traiter</h2>
          <p className="mt-1 text-sm text-muted-foreground">Les éléments de votre boîte de réception.</p>
        </div>
        <Link href="/inbox" className="inline-flex items-center gap-1 text-sm font-bold text-primary">Ouvrir la boîte <ArrowRight size={16} /></Link>
      </div>
      <div className="my-4 flex flex-wrap gap-2" aria-label="Filtrer les éléments">
        {([["all", "Tous"], ["priority", "Prioritaires"]] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
            className={filter === key ? "rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white" : "rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground"}>
            {label}{status === "ready" && " · " + (key === "all" ? items.length : priority.length)}
          </button>
        ))}
      </div>
      {status === "loading" && <p role="status" className="py-6 text-sm text-muted-foreground">Chargement des éléments…</p>}
      {status === "error" && <div role="alert" className="rounded-xl border border-border p-4 text-sm">
        <p>La boîte de réception est momentanément indisponible.</p>
        <button onClick={() => setRevision((n) => n + 1)} className="mt-2 inline-flex items-center gap-2 font-bold text-primary"><RefreshCw size={15} /> Réessayer</button>
      </div>}
      {status === "ready" && (displayed.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border px-4 py-8 text-center">
          <CheckCircle2 className="text-primary" size={28} />
          <p className="mt-2 font-bold">{filter === "priority" ? "Aucun élément prioritaire" : "Aucun élément à traiter"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Les nouveaux éléments apparaîtront ici.</p>
        </div>
      ) : <ul className="divide-y divide-border">
        {displayed.slice(0, 8).map((item) => <li key={item.category + item.id}>
          <Link href={item.href} className="flex items-start gap-3 rounded-lg py-3 hover:bg-muted/40">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><ClipboardList size={17} /></span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-primary">{categories[item.category] ?? "Suivi"}</span>
              <span className="block break-words text-sm font-semibold">{item.title}</span><span className="block break-words text-xs text-muted-foreground">{item.detail}</span></span>
            <ArrowRight size={16} className="mt-2 shrink-0 text-muted-foreground" />
          </Link>
        </li>)}
      </ul>)}
    </section>
  );
}
