"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AssistantCloture } from "@/components/cloture/AssistantCloture";
import { CheckCircle2, Circle, LockKeyhole, RefreshCw, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type CloseItem = { key: string; title: string; status: "PENDING" | "DONE"; evidence: string | null; notes: string | null; completedById: string | null; completedAt: string | null };
type CloseData = { version: 1; period: string; status: "OPEN" | "UNDER_REVIEW" | "CLOSED"; items: CloseItem[]; preparedById: string | null; preparedAt: string | null; approvedById: string | null; approvedAt: string | null; reviewEvidence: string | null };
type Readiness = { canRequestReview: boolean; completedControls: number; totalControls: number; locked: boolean; pendingEntries: number; blockers: { code: string; title: string; count: number; detail: string }[] };
type CloseResponse = { client: Client; close: CloseData | null; lock: { lockedAt: string; reason: string } | null; pendingEntries: number; readiness: Readiness | null; currentUserId: string; canApprove: boolean; preparedByName: string | null; approvedByName: string | null };

const clientName = (client: Client) => client.companyName || [client.firstName, client.lastName].filter(Boolean).join(" ") || "Client sans nom";
const currentPeriod = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`; };

export default function MonthlyClosePage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [period, setPeriod] = useState(currentPeriod());
  const [data, setData] = useState<CloseResponse | null>(null);
  const [reviewEvidence, setReviewEvidence] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    const response = await fetch("/api/clients?limit=500&isActive=true");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Impossible de charger les clients.");
    const list = (payload.clients ?? []) as Client[];
    setClients(list);
    setClientId((current) => current || dossierParDefaut(list));
  }, []);

  const loadClose = useCallback(async () => {
    if (!clientId || !period) { setData(null); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const response = await fetch(`/api/comptabilite/cloture-mensuelle?clientId=${encodeURIComponent(clientId)}&period=${encodeURIComponent(period)}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Impossible de charger le dossier mensuel.");
      setData(payload as CloseResponse);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de charger le dossier mensuel.");
    } finally { setLoading(false); }
  }, [clientId, period]);

  useEffect(() => { void loadClients().catch((cause) => setError(cause instanceof Error ? cause.message : "Chargement des clients impossible.")); }, [loadClients]);
  useEffect(() => { void loadClose(); }, [loadClose]);

  const mutate = async (body: Record<string, unknown>) => {
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/comptabilite/cloture-mensuelle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, period, ...body }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Action impossible.");
      await loadClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Action impossible."); }
    finally { setBusy(false); }
  };

  const updateItem = (key: string, patch: Partial<CloseItem>) => setData((current) => current?.close ? { ...current, close: { ...current.close, items: current.close.items.map((item) => item.key === key ? { ...item, ...patch } : item) } } : current);
  const close = data?.close;
  const readiness = data?.readiness;

  return <main className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.2em] text-primary">Comptabilité · cycle mensuel</p><h1 className="mt-1 text-2xl font-black text-white">Clôture mensuelle guidée</h1><p className="mt-1 max-w-2xl text-sm text-slate-400">Contrôles documentés, verrou de période et approbation indépendante avant validation.</p></div><button type="button" onClick={() => void loadClose()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300"><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />Actualiser</button></header>
    <section className="apix-card grid gap-4 md:grid-cols-[1fr_220px]"><label className="text-xs font-bold text-slate-400">Dossier client<select value={clientId} onChange={(event) => setClientId(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"><option value="">Sélectionner un client</option>{clients.map((client) => <option key={client.id} value={client.id}>{clientName(client)}</option>)}</select></label><label className="text-xs font-bold text-slate-400">Période comptable<input type="month" value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white" /></label></section>
    {error && <p role="alert" className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
    {loading ? <section className="apix-card text-sm text-slate-400">Chargement de la période…</section> : !clientId ? <section className="apix-card text-sm text-slate-400">Sélectionnez un dossier client.</section> : !close ? <section className="apix-card space-y-3"><h2 className="font-bold text-white">Aucun dossier de clôture pour {period}</h2><p className="text-sm text-slate-400">Le dossier conserve les contrôles, les preuves et l’identité des personnes qui préparent et approuvent la période.</p><button type="button" disabled={busy} onClick={() => void mutate({ action: "START" })} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Démarrer la clôture mensuelle</button></section> : <>
      <AssistantCloture clientId={clientId} periode={period} />
      <section className="grid gap-3 sm:grid-cols-3"><div className="apix-card"><p className="text-xs text-slate-400">Contrôles avec preuve</p><p className="mt-1 text-xl font-black text-white">{readiness?.completedControls ?? 0}/{readiness?.totalControls ?? 0}</p></div><div className="apix-card"><p className="text-xs text-slate-400">Période</p><p className={cn("mt-1 flex items-center gap-2 text-sm font-bold", data?.lock ? "text-emerald-300" : "text-amber-300")}>{data?.lock ? <LockKeyhole className="h-4 w-4" /> : <Circle className="h-4 w-4" />}{data?.lock ? "Verrouillée" : "À verrouiller"}</p></div><div className="apix-card"><p className="text-xs text-slate-400">Écritures en attente</p><p className={cn("mt-1 text-xl font-black", data?.pendingEntries ? "text-rose-300" : "text-emerald-300")}>{data?.pendingEntries ?? 0}</p></div></section>
      {readiness?.blockers.length ? <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4"><h2 className="font-bold text-amber-100">À résoudre avant la revue</h2><ul className="mt-2 space-y-2">{readiness.blockers.map((blocker) => <li key={blocker.code} className="text-sm text-amber-100/80"><strong>{blocker.title} ({blocker.count})</strong> — {blocker.detail}</li>)}</ul></section> : null}
      {close.status === "CLOSED" && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-100"><div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5" /><div><p className="font-bold">Période approuvée et clôturée par {data?.approvedByName ?? "utilisateur non disponible"}</p><p className="text-xs">{close.approvedAt ? new Date(close.approvedAt).toLocaleString("fr-FR") : ""} · Revue : {close.reviewEvidence}</p></div></div>{data?.canApprove && <button type="button" disabled={busy} onClick={() => { const reason = window.prompt("Motif de réouverture de la période (10 caractères minimum)"); if (reason) void mutate({ action: "REOPEN", reason }); }} className="rounded-lg border border-amber-400/30 px-3 py-2 text-xs font-bold text-amber-200 disabled:opacity-50">Rouvrir avec motif</button>}</section>}
      {close.status === "OPEN" && data?.lock && <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-100">La période est encore verrouillée. Pour corriger des écritures, <Link href={`/etats-financiers/import?clientId=${encodeURIComponent(clientId)}&periode=${encodeURIComponent(period)}`} className="font-bold underline">ouvrez la gestion du verrou comptable</Link> après la réouverture documentée.</div>}
      {close.status === "UNDER_REVIEW" && <section className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-cyan-100"><p className="font-bold">Dossier transmis en revue</p><p className="mt-1 text-xs">Préparé par {data?.preparedByName ?? "utilisateur non disponible"} · {close.preparedAt ? new Date(close.preparedAt).toLocaleString("fr-FR") : "date non disponible"}. Le préparateur et le réviseur doivent être deux personnes distinctes.</p>{data?.canApprove && data.currentUserId !== close.preparedById && <div className="mt-3 space-y-2"><label className="block text-xs font-bold">Note de revue<textarea value={reviewEvidence} onChange={(event) => setReviewEvidence(event.target.value)} rows={3} maxLength={2000} placeholder="Décrire les vérifications et conclusions de la revue (20 caractères minimum)" className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white" /></label><button type="button" disabled={busy || reviewEvidence.trim().length < 20} onClick={() => void mutate({ action: "APPROVE", reviewEvidence })} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Approuver et clôturer</button></div>}</section>}
      <section className="space-y-3"><div><h2 className="text-lg font-bold text-white">Contrôles · {period}</h2><p className="text-sm text-slate-400">Chaque contrôle terminé exige une référence vérifiable de pièce ou de rapprochement.</p></div>{close.items.filter((item) => item.key !== "REVIEW").map((item) => <article key={item.key} className={cn("apix-card space-y-3", close.status !== "OPEN" && "opacity-80")}><div className="flex items-center gap-2">{item.status === "DONE" ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Circle className="h-4 w-4 text-slate-500" />}<h3 className="font-semibold text-white">{item.title}</h3></div><div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"><label className="text-[11px] font-bold text-slate-500">Référence de preuve<input disabled={close.status !== "OPEN" || busy} value={item.evidence ?? ""} onChange={(event) => updateItem(item.key, { evidence: event.target.value })} placeholder="Ex. relevé bancaire, pièce AC-08" className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-sm text-white disabled:opacity-70" /></label><label className="text-[11px] font-bold text-slate-500">Notes<textarea disabled={close.status !== "OPEN" || busy} value={item.notes ?? ""} onChange={(event) => updateItem(item.key, { notes: event.target.value })} rows={1} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-2 text-sm text-white disabled:opacity-70" /></label>{close.status === "OPEN" && <button type="button" disabled={busy} onClick={() => void mutate({ action: "SAVE_ITEM", key: item.key, status: item.status === "DONE" ? "PENDING" : "DONE", evidence: item.evidence, notes: item.notes })} className="self-end rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{item.status === "DONE" ? "Rouvrir" : "Enregistrer le contrôle"}</button>}</div></article>)}</section>
      {close.status === "OPEN" && <footer className="apix-card flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-white">Revue indépendante</p><p className="text-xs text-slate-400">Préparez le dossier après traitement des écritures et verrouillage de la période.</p></div><button type="button" disabled={busy || !readiness?.canRequestReview} onClick={() => void mutate({ action: "REQUEST_REVIEW" })} className="rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Transmettre en revue</button></footer>}
    </>}
  </main>;
}
