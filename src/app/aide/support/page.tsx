"use client";

import { useCallback, useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";

type Ticket = { id: string; numero: number; sujet: string; categorie: string; priorite: string; statut: string; createdAt: string; updatedAt: string; satisfaction: number | null; auteurNom: string };
type Message = { id: string; auteur: string; auteurNom: string; texte: string; createdAt: string };
type Liste = { tickets: Ticket[]; categories: Record<string, string>; priorites: Record<string, string>; statuts: Record<string, string> };

export default function SupportPage() {
  const [l, setL] = useState<Liste | null>(null);
  const [ouvert, setOuvert] = useState<{ ticket: Ticket; messages: Message[] } | null>(null);
  const [msg, setMsg] = useState("");
  const [f, setF] = useState({ sujet: "", categorie: "QUESTION", priorite: "NORMALE", texte: "" });
  const [reponse, setReponse] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const charger = useCallback(async () => { const r = await fetch("/api/support"); const j = await r.json().catch(() => ({})); if (r.ok) setL(j); else setMsg(j.error ?? "Erreur."); }, []);
  const ouvrir = useCallback(async (id: string) => { const r = await fetch(`/api/support/${id}`); if (r.ok) setOuvert(await r.json()); }, []);
  useEffect(() => {
    void charger();
    const q = new URLSearchParams(window.location.search);
    const id = q.get("ticket");
    if (id) void ouvrir(id);
    const ecran = q.get("ecran");
    if (ecran && !ecran.startsWith("/aide")) setF((x) => ({ ...x, sujet: x.sujet || `Écran « ${(q.get("titre") || ecran).slice(0, 80)} »`, texte: x.texte || `Écran concerné : ${ecran.slice(0, 200)}\n\nCe que j'ai fait :\n\nCe qui s'est passé :\n` }));
  }, [charger, ouvrir]);
  const poster = async (url: string, corps: object) => { setEnvoi(true); const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); const j = await r.json().catch(() => ({})); setEnvoi(false); setMsg(r.ok ? j.message : j.error ?? "Erreur."); return r.ok; };
  const dt = (s: string) => new Date(s).toLocaleString("fr-FR");
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><LifeBuoy /> Assistance</h1>
        <p className="page-subtitle">Écrivez à l&apos;équipe Cabinet 360 : question, anomalie, facturation ou demande d&apos;évolution. La réponse arrive ici et par e-mail. Pour une question d&apos;utilisation simple, l&apos;assistant de la page Aide répond tout de suite.</p>
      </div>
      {msg && <p className="rounded bg-slate-100 p-2 text-sm">{msg}</p>}
      {ouvert ? (
        <section className="apix-card space-y-3 p-5">
          <div className="flex justify-between"><h2 className="font-semibold">N° {ouvert.ticket.numero} — {ouvert.ticket.sujet}</h2><button className="underline text-sm" onClick={() => { setOuvert(null); void charger(); }}>Retour à la liste</button></div>
          <p className="text-sm text-muted-foreground">{l?.statuts[ouvert.ticket.statut] ?? ouvert.ticket.statut} · {l?.categories[ouvert.ticket.categorie]} · priorité {l?.priorites[ouvert.ticket.priorite]?.toLowerCase()}</p>
          <div className="space-y-2">{ouvert.messages.map((m) => <div key={m.id} className={`rounded-lg p-3 text-sm ${m.auteur === "SUPPORT" ? "bg-emerald-50" : "bg-slate-50"}`}><div className="mb-1 text-xs text-muted-foreground">{m.auteur === "SUPPORT" ? `Support Cabinet 360 (${m.auteurNom})` : m.auteurNom} — {dt(m.createdAt)}</div><div className="whitespace-pre-wrap">{m.texte}</div></div>)}</div>
          {ouvert.ticket.statut !== "FERME" && <>
            <textarea className="h-28 w-full rounded border p-2 text-sm" placeholder="Votre réponse" value={reponse} onChange={(e) => setReponse(e.target.value)} />
            <div className="flex gap-2">
              <button disabled={envoi || reponse.trim().length < 2} className="apix-btn apix-btn-primary" onClick={async () => { if (await poster(`/api/support/${ouvert.ticket.id}`, { action: "repondre", texte: reponse })) { setReponse(""); void ouvrir(ouvert.ticket.id); } }}>Envoyer</button>
              <button className="apix-btn" onClick={async () => { if (await poster(`/api/support/${ouvert.ticket.id}`, { action: "fermer" })) void ouvrir(ouvert.ticket.id); }}>Ma demande est résolue</button>
            </div>
          </>}
          {(ouvert.ticket.statut === "RESOLU" || ouvert.ticket.statut === "FERME") && <div className="text-sm">Votre avis sur cette réponse : {[1, 2, 3, 4, 5].map((n) => <button key={n} className={`mx-0.5 text-xl ${ouvert.ticket.satisfaction && n <= ouvert.ticket.satisfaction ? "text-amber-500" : "text-slate-300"}`} onClick={async () => { if (await poster(`/api/support/${ouvert.ticket.id}`, { action: "noter", note: n })) void ouvrir(ouvert.ticket.id); }}>★</button>)}</div>}
        </section>
      ) : <>
        <section className="apix-card space-y-2 p-5">
          <h2 className="font-semibold">Nouvelle demande</h2>
          <input className="w-full rounded border p-2 text-sm" placeholder="Sujet" value={f.sujet} onChange={(e) => setF({ ...f, sujet: e.target.value })} />
          <div className="flex flex-wrap gap-2">
            <select className="rounded border p-1.5 text-sm" value={f.categorie} onChange={(e) => setF({ ...f, categorie: e.target.value })}>{l && Object.entries(l.categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className="rounded border p-1.5 text-sm" value={f.priorite} onChange={(e) => setF({ ...f, priorite: e.target.value })}>{l && Object.entries(l.priorites).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          <textarea className="h-36 w-full rounded border p-2 text-sm" placeholder="Décrivez votre demande : écran concerné, ce que vous avez fait, ce qui s'est passé. Ne mettez jamais de mot de passe." value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} />
          <button disabled={envoi} className="apix-btn apix-btn-primary" onClick={async () => { if (await poster("/api/support", f)) { setF({ sujet: "", categorie: "QUESTION", priorite: "NORMALE", texte: "" }); void charger(); } }}>Envoyer la demande</button>
        </section>
        <section className="apix-card p-5">
          <h2 className="mb-2 font-semibold">Demandes du cabinet</h2>
          <table className="w-full text-sm"><tbody>{l?.tickets.map((t) => <tr key={t.id} className="cursor-pointer border-t hover:bg-slate-50" onClick={() => void ouvrir(t.id)}><td className="py-2">N° {t.numero}</td><td>{t.sujet}<div className="text-xs text-muted-foreground">{t.auteurNom}</div></td><td>{l.statuts[t.statut] ?? t.statut}</td><td className="text-xs text-muted-foreground">mis à jour le {dt(t.updatedAt)}</td></tr>)}{l && !l.tickets.length && <tr><td className="text-muted-foreground">Aucune demande.</td></tr>}</tbody></table>
        </section>
      </>}
    </div>
  );
}
