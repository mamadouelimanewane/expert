"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Inbox, Loader2, Mail, RefreshCw, UserCheck } from "lucide-react";
import { toast } from "@/lib/toast";

// Boîte mail de l'équipe : chaque e-mail entrant est rattaché au dossier du
// client, classé (pièces, fiscal, honoraires, rendez-vous, juridique), signalé
// s'il est urgent, attribué à un collaborateur et suivi jusqu'à « traité ».

type Email = { id: string; sender: string; subject: string | null; preview: string | null; content: string; date: string; read: boolean; clientId: string | null; statut: string | null; categorie: string | null; urgence: boolean | null; assigneAId: string | null; tags: string[] };
type Ref = { id: string; nom: string };
const FILTRES: [string, string][] = [["a-traiter", "À traiter"], ["moi", "Pour moi"], ["urgents", "Urgents"], ["sans-dossier", "Sans dossier"], ["tous", "Tous"]];
const STATUTS: Record<string, string> = { A_TRAITER: "À traiter", EN_COURS: "En cours", TRAITE: "Traité" };

export default function BoiteEquipePage() {
  const [filtre, setFiltre] = useState("a-traiter");
  const [d, setD] = useState<{ emails: Email[]; clients: Ref[]; equipe: Ref[]; categories: Record<string, string>; imapConfigure: boolean; entrantConfigure: boolean; moi: string } | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [synchro, setSynchro] = useState(false);

  const charger = useCallback(async () => {
    const r = await fetch(`/api/emails/equipe?filtre=${filtre}`); const x = await r.json();
    if (r.ok) setD(x); else toast.error(x.error);
  }, [filtre]);
  useEffect(() => { charger(); }, [charger]);

  const synchroniser = async () => {
    setSynchro(true);
    try {
      const r = await fetch("/api/emails/equipe", { method: "POST" }); const x = await r.json();
      if (!r.ok) toast.error(x.error); else { toast.success(`${x.synchro ? `${x.synchro.synced} nouveau(x) message(s), ` : ""}${x.tries} trié(s), ${x.rattaches} rattaché(s) à un dossier.`); charger(); }
    } finally { setSynchro(false); }
  };
  const maj = async (id: string, champs: Record<string, unknown>) => {
    const r = await fetch("/api/emails/equipe", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...champs }) });
    if (!r.ok) toast.error((await r.json()).error); else charger();
  };

  const clients = useMemo(() => new Map((d?.clients ?? []).map((c) => [c.id, c.nom])), [d]);
  const equipe = useMemo(() => new Map((d?.equipe ?? []).map((c) => [c.id, c.nom])), [d]);
  const courant = d?.emails.find((e) => e.id === selection) ?? null;
  const champ = "rounded-lg border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="p-6 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title flex items-center gap-2"><Mail /> Boîte mail de l&apos;équipe</h1>
          <p className="page-subtitle">Les e-mails des clients arrivent rattachés à leur dossier, classés et signalés s&apos;ils sont urgents. Attribuez-les, suivez-les jusqu&apos;à « traité » : plus aucun message ne se perd dans une boîte personnelle.</p>
        </div>
        <button onClick={synchroniser} disabled={synchro} className="apix-btn-primary inline-flex items-center gap-2">{synchro ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Relever et trier</button>
      </div>
      {d && !d.imapConfigure && !d.entrantConfigure && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-[#92400E]">Aucune arrivée d&apos;e-mails configurée. Deux possibilités : la boîte du cabinet en IMAP (IMAP_HOST, IMAP_USER, IMAP_PASSWORD), ou le transfert automatique vers l&apos;adresse /api/webhooks/email-entrant?cabinet=&lt;identifiant&gt; avec la clé EMAIL_ENTRANT_TOKEN.</p>
      )}
      <div className="flex flex-wrap gap-1">{FILTRES.map(([k, l]) => <button key={k} onClick={() => setFiltre(k)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold border ${filtre === k ? "bg-primary text-[#FFFFFF] border-transparent" : "border-border"}`}>{l}</button>)}</div>

      {!d ? <Loader2 className="animate-spin" /> : (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="apix-card lg:col-span-2 max-h-[70vh] overflow-auto divide-y divide-border">
            {d.emails.length === 0 && <p className="p-6 text-sm text-muted-foreground flex items-center gap-2"><Inbox size={16} /> Rien ici.</p>}
            {d.emails.map((e) => (
              <button key={e.id} onClick={() => { setSelection(e.id); if (!e.read) maj(e.id, { read: true }); }} className={`block w-full p-3 text-left hover:bg-muted/50 ${selection === e.id ? "bg-muted" : ""}`}>
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className={e.read ? "" : "font-bold text-foreground"}>{e.sender}</span><span>{new Date(e.date).toLocaleDateString("fr-FR")}</span></div>
                <p className={`text-sm truncate ${e.read ? "" : "font-semibold"}`}>{e.urgence && <AlertTriangle size={13} className="inline mr-1 text-[#B91C1C]" />}{e.subject || "(Sans objet)"}</p>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                  {e.categorie && <span className="rounded bg-muted px-1.5 py-0.5">{d.categories[e.categorie] ?? e.categorie}</span>}
                  <span className={`rounded px-1.5 py-0.5 ${e.clientId ? "bg-emerald-100 text-[#065F46]" : "bg-amber-100 text-[#92400E]"}`}>{e.clientId ? clients.get(e.clientId) ?? "Dossier" : "Sans dossier"}</span>
                  {e.assigneAId && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[#075985]">{equipe.get(e.assigneAId)}</span>}
                  {e.statut === "TRAITE" && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[#065F46]">Traité</span>}
                </div>
              </button>
            ))}
          </div>
          <div className="apix-card lg:col-span-3 p-4">
            {!courant ? <p className="text-sm text-muted-foreground">Choisissez un message.</p> : (
              <div className="space-y-3">
                <div><p className="text-xs text-muted-foreground">{courant.sender} · {new Date(courant.date).toLocaleString("fr-FR")}</p><h2 className="text-lg font-semibold">{courant.subject || "(Sans objet)"}</h2></div>
                <div className="flex flex-wrap gap-2 text-sm">
                  <select value={courant.clientId ?? ""} onChange={(e) => maj(courant.id, { clientId: e.target.value || null })} className={champ}><option value="">Sans dossier</option>{d.clients.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
                  <select value={courant.categorie ?? "AUTRE"} onChange={(e) => maj(courant.id, { categorie: e.target.value })} className={champ}>{Object.entries(d.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <select value={courant.assigneAId ?? ""} onChange={(e) => maj(courant.id, { assigneAId: e.target.value || null })} className={champ}><option value="">Non attribué</option>{d.equipe.map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}</select>
                  <select value={courant.statut ?? "A_TRAITER"} onChange={(e) => maj(courant.id, { statut: e.target.value })} className={champ}>{Object.entries(STATUTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                </div>
                <div className="flex gap-2">
                  {courant.assigneAId !== d.moi && <button onClick={() => maj(courant.id, { assigneAId: d.moi, statut: "EN_COURS" })} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm"><UserCheck size={14} /> Je m&apos;en occupe</button>}
                  {courant.statut !== "TRAITE" && <button onClick={() => maj(courant.id, { statut: "TRAITE" })} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm"><CheckCircle2 size={14} /> Marquer traité</button>}
                  {courant.clientId && <a href={`/clients/${courant.clientId}`} className="rounded-lg border border-border px-3 py-1.5 text-sm">Ouvrir le dossier</a>}
                </div>
                <div className="whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm max-h-[50vh] overflow-auto">{courant.content}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
