"use client";

import { compresserImage } from "@/lib/portail/envoi-photo";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bot, Calendar, Camera, CheckCircle2, ChevronRight, Inbox, ListChecks, Loader2, Mail, PenLine, Smartphone } from "lucide-react";
import { toast } from "@/lib/toast";
import { InstallerApplication } from "@/components/pwa/InstallerApplication";

// « Ma journée » : l'application mobile des collaborateurs. Ce qui m'attend
// aujourd'hui, mes e-mails à traiter, mes rendez-vous, et le scan d'une pièce
// directement dans le dossier d'un client, depuis le téléphone.

type Item = { id: string; category: string; title: string; detail: string; href: string; priority: number };
type Reunion = { id: string; title: string; startTime: string; client?: { companyName?: string | null } | null };

export default function MaJourneePage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [emails, setEmails] = useState<number | null>(null);
  const [reunions, setReunions] = useState<Reunion[]>([]);
  const [clients, setClients] = useState<{ id: string; nom: string }[]>([]);
  const [clientId, setClientId] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const photo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/inbox").then((r) => r.json()).then((d) => setItems(d.items ?? [])).catch(() => setItems([]));
    fetch("/api/emails/equipe?filtre=moi").then((r) => r.json()).then((d) => setEmails((d.emails ?? []).length)).catch(() => {});
    fetch("/api/meetings").then((r) => r.json()).then((d) => setReunions(d.meetings ?? [])).catch(() => {});
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setClients((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => {});
  }, []);

  const aujourdHui = useMemo(() => {
    const j = new Date().toDateString();
    return reunions.filter((r) => new Date(r.startTime).toDateString() === j).sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [reunions]);
  const urgentes = (items ?? []).filter((i) => i.priority >= 4).slice(0, 8);

  const scanner = async (fichiers: FileList | null) => {
    const f = fichiers?.[0];
    if (!f || !clientId) return;
    setEnvoi(true);
    try {
      const fd = new FormData(); fd.append("file", await compresserImage(f)); fd.append("clientId", clientId); fd.append("type", "FACTURE");
      const r = await fetch("/api/documents", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (r.ok) toast.success("Pièce déposée dans le dossier : la lecture automatique démarre."); else toast.error(d.error || "Dépôt impossible.");
    } finally { setEnvoi(false); if (photo.current) photo.current.value = ""; }
  };

  const tuile = "apix-card flex items-center gap-3 p-4";
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <div>
        <h1 className="page-title flex items-center gap-2"><Smartphone /> Ma journée</h1>
        <p className="page-subtitle">{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>
      <InstallerApplication />

      <div className="apix-card space-y-3 p-4">
        <p className="flex items-center gap-2 font-semibold"><Camera className="h-5 w-5" /> Scanner une pièce</p>
        <select value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"><option value="">Dossier du client…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
        <input ref={photo} type="file" accept="image/*,application/pdf" capture="environment" className="hidden" onChange={(e) => scanner(e.target.files)} />
        <button disabled={!clientId || envoi} onClick={() => photo.current?.click()} className="apix-btn-primary flex w-full items-center justify-center gap-2 py-3 disabled:opacity-50">{envoi ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />} Photographier la facture ou le reçu</button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/emails" className={tuile}><Mail className="h-6 w-6 text-primary" /><div><p className="text-2xl font-bold">{emails ?? "…"}</p><p className="text-xs text-muted-foreground">e-mails pour moi</p></div></Link>
        <Link href="/inbox" className={tuile}><Inbox className="h-6 w-6 text-primary" /><div><p className="text-2xl font-bold">{items ? items.length : "…"}</p><p className="text-xs text-muted-foreground">à traiter</p></div></Link>
      </div>

      <div className="apix-card p-4">
        <p className="flex items-center gap-2 font-semibold"><Calendar className="h-5 w-5" /> Rendez-vous du jour</p>
        {aujourdHui.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Aucun rendez-vous aujourd&apos;hui.</p> : (
          <ul className="mt-2 divide-y divide-border text-sm">{aujourdHui.map((r) => <li key={r.id} className="py-2"><b>{new Date(r.startTime).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</b> · {r.title}{r.client?.companyName ? ` — ${r.client.companyName}` : ""}</li>)}</ul>
        )}
      </div>

      <div className="apix-card p-4">
        <p className="flex items-center gap-2 font-semibold"><ListChecks className="h-5 w-5" /> Le plus urgent</p>
        {items === null ? <Loader2 className="mt-2 h-4 w-4 animate-spin" /> : urgentes.length === 0 ? <p className="mt-2 flex items-center gap-2 text-sm text-[#047857]"><CheckCircle2 className="h-4 w-4" /> Rien d&apos;urgent.</p> : (
          <ul className="mt-2 divide-y divide-border">{urgentes.map((i) => (
            <li key={i.category + i.id}><Link href={i.href} className="flex items-center justify-between gap-2 py-2.5 text-sm"><span><span className="font-medium">{i.title}</span><br /><span className="text-xs text-muted-foreground">{i.detail}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Link></li>
          ))}</ul>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 text-center text-xs font-semibold">
        <Link href="/collegue-ia" className="apix-card p-3"><Bot className="mx-auto mb-1 h-5 w-5 text-primary" />Collègue IA</Link>
        <Link href="/demandes" className="apix-card p-3"><ListChecks className="mx-auto mb-1 h-5 w-5 text-primary" />Demandes</Link>
        <Link href="/signatures" className="apix-card p-3"><PenLine className="mx-auto mb-1 h-5 w-5 text-primary" />Signatures</Link>
      </div>
    </div>
  );
}
