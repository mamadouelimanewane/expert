"use client";

import { useCallback, useEffect, useState } from "react";
import { appeler, dt, dth } from "./outils";
import { LoadingState } from "@/components/ui/LoadingState";
import { confirmer } from "@/components/ui/Confirmation";

type Ticket = { id: string; numero: number; cabinetId: string; cabinet: string; auteurNom: string; sujet: string; categorie: string; priorite: string; statut: string; assigneA: string | null; createdAt: string; updatedAt: string; enRetard: boolean; satisfaction: number | null };
type Liste = { tickets: Ticket[]; stats: { ouverts: number; crees30j: number; resolus30j: number; delaiPremiereReponseH: number | null }; categories: Record<string, string>; priorites: Record<string, string>; statuts: Record<string, string> };
type Detail = { ticket: Ticket & { page: string | null }; messages: { id: string; auteur: string; auteurNom: string; texte: string; interne: boolean; createdAt: string }[]; cabinet: { nom: string; raisonSociale: string | null; plan: string; statut: string; pays: string } | null; autres: { id: string; numero: number; sujet: string; statut: string; createdAt: string }[] };
const SOUS = ["Tickets", "Annonces et incidents", "Avis des cabinets"] as const;

export function OngletSupport() {
  const [sous, setSous] = useState<(typeof SOUS)[number]>("Tickets");
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-3 text-sm">
      <nav className="flex flex-wrap gap-1">{SOUS.map((s) => <button key={s} onClick={() => { setSous(s); setMsg(""); }} className={`rounded px-3 py-1 ${sous === s ? "bg-slate-900 text-white" : "border bg-white"}`}>{s}</button>)}</nav>
      {msg && <p className="rounded bg-slate-100 p-2">{msg}</p>}
      {sous === "Tickets" && <Tickets setMsg={setMsg} />}
      {sous === "Annonces et incidents" && <Annonces setMsg={setMsg} />}
      {sous === "Avis des cabinets" && <Avis />}
    </div>
  );
}

function Tickets({ setMsg }: { setMsg: (m: string) => void }) {
  const [filtre, setFiltre] = useState("");
  const [l, setL] = useState<Liste | null>(null);
  const [d, setD] = useState<Detail | null>(null);
  const [texte, setTexte] = useState("");
  const [interne, setInterne] = useState(false);
  const charger = useCallback(async () => { const r = await appeler<Liste>(`/api/backoffice/support${filtre ? `?statut=${filtre}` : ""}`); if (r.ok) setL(r.d); else setMsg(r.d.error ?? "Erreur."); }, [filtre, setMsg]);
  const ouvrir = async (id: string) => { const r = await appeler<Detail>(`/api/backoffice/support?vue=ticket&id=${id}`); if (r.ok) setD(r.d); };
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { const r = await appeler("/api/backoffice/support", corps); setMsg(r.d.message ?? r.d.error ?? ""); if (d) void ouvrir(d.ticket.id); void charger(); return r.ok; };
  if (!l) return <LoadingState />;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-4">{[["Tickets ouverts", l.stats.ouverts], ["Créés (30 j)", l.stats.crees30j], ["Résolus (30 j)", l.stats.resolus30j], ["1re réponse en moyenne", l.stats.delaiPremiereReponseH === null ? "—" : `${l.stats.delaiPremiereReponseH} h`]].map(([t, v]) => <div key={t as string} className="rounded-xl border bg-white p-3"><div className="text-xs text-slate-500">{t}</div><div className="text-2xl font-bold">{v}</div></div>)}</div>
      <div className="grid gap-3 lg:grid-cols-5">
        <section className="rounded border bg-white p-3 lg:col-span-2">
          <select className="mb-2 rounded border p-1" value={filtre} onChange={(e) => setFiltre(e.target.value)}><option value="">À traiter</option>{Object.entries(l.statuts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}<option value="tous">Tous</option></select>
          <ul className="max-h-[36rem] space-y-1 overflow-auto">{l.tickets.map((t) => <li key={t.id}><button onClick={() => void ouvrir(t.id)} className={`w-full rounded border p-2 text-left text-xs ${d?.ticket.id === t.id ? "border-slate-900" : ""} ${t.enRetard ? "bg-red-50" : t.priorite === "URGENTE" ? "bg-amber-50" : ""}`}>
            <div className="flex justify-between"><b>N° {t.numero} — {t.sujet}</b><span>{l.statuts[t.statut]}</span></div>
            <div className="text-slate-500">{t.cabinet} · {t.auteurNom} · {l.priorites[t.priorite]}{t.enRetard ? " · délai de réponse dépassé" : ""}{t.assigneA ? ` · ${t.assigneA}` : " · non assigné"}</div>
            <div className="text-slate-400">mis à jour le {dth(t.updatedAt)}</div>
          </button></li>)}{!l.tickets.length && <li className="text-slate-500">Aucun ticket.</li>}</ul>
        </section>
        <section className="rounded border bg-white p-3 lg:col-span-3">
          {!d ? <p className="text-slate-500">Choisissez un ticket.</p> : <div className="space-y-2">
            <div className="flex justify-between"><h3 className="font-semibold">N° {d.ticket.numero} — {d.ticket.sujet}</h3><button className="underline text-xs" onClick={() => setD(null)}>Fermer</button></div>
            <p className="text-xs text-slate-500">{d.cabinet?.raisonSociale || d.cabinet?.nom} ({d.cabinet?.plan}, {d.cabinet?.statut}, {d.cabinet?.pays}) · {l.categories[d.ticket.categorie]} · ouvert le {dth(d.ticket.createdAt)}{d.ticket.page ? ` · page ${d.ticket.page}` : ""}{d.ticket.satisfaction ? ` · satisfaction ${d.ticket.satisfaction}/5` : ""}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <select className="rounded border p-1" value={d.ticket.statut} onChange={(e) => void agir({ action: "modifier", id: d.ticket.id, statut: e.target.value })}>{Object.entries(l.statuts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select className="rounded border p-1" value={d.ticket.priorite} onChange={(e) => void agir({ action: "modifier", id: d.ticket.id, priorite: e.target.value })}>{Object.entries(l.priorites).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <button className="underline" onClick={() => { const a = prompt("Assigner à (adresse de l'opérateur) :", d.ticket.assigneA ?? ""); if (a !== null) void agir({ action: "modifier", id: d.ticket.id, assigneA: a || null }); }}>assigner</button>
            </div>
            <div className="max-h-96 space-y-2 overflow-auto">{d.messages.map((m) => <div key={m.id} className={`rounded p-2 ${m.interne ? "border border-dashed border-amber-400 bg-amber-50" : m.auteur === "SUPPORT" ? "bg-emerald-50" : "bg-slate-50"}`}><div className="text-xs text-slate-500">{m.interne ? "Note interne — " : ""}{m.auteurNom} — {dth(m.createdAt)}</div><div className="whitespace-pre-wrap">{m.texte}</div></div>)}</div>
            <textarea className="h-28 w-full rounded border p-2" placeholder={interne ? "Note interne (invisible pour le cabinet)" : "Réponse au cabinet (envoyée aussi par e-mail)"} value={texte} onChange={(e) => setTexte(e.target.value)} />
            <div className="flex items-center gap-3"><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={interne} onChange={(e) => setInterne(e.target.checked)} /> note interne</label><button disabled={texte.trim().length < 2} className="rounded bg-slate-900 px-3 py-1 text-white disabled:opacity-50" onClick={async () => { if (await agir({ action: "repondre", id: d.ticket.id, texte, interne })) setTexte(""); }}>{interne ? "Ajouter la note" : "Répondre"}</button><button className="underline text-xs" onClick={() => void agir({ action: "modifier", id: d.ticket.id, statut: "RESOLU" })}>marquer résolu</button></div>
            {d.autres.length > 0 && <div className="text-xs text-slate-500">Autres demandes du cabinet : {d.autres.map((a) => <button key={a.id} className="mr-2 underline" onClick={() => void ouvrir(a.id)}>n° {a.numero} ({l.statuts[a.statut]})</button>)}</div>}
          </div>}
        </section>
      </div>
    </div>
  );
}

type Annonce = { id: string; titre: string; message: string; type: string; cible: string; cabinetCible: string | null; debut: string; fin: string | null; active: boolean; publique: boolean; statutIncident: string | null; suivi: { date: string; texte: string }[] | null; creePar: string };
const vide = { id: "", titre: "", message: "", type: "INFO", cible: "TOUS", cabinetCible: "", fin: "", active: true, publique: false };

function Annonces({ setMsg }: { setMsg: (m: string) => void }) {
  const [d, setD] = useState<{ annonces: Annonce[]; maintenance: { active: boolean; message: string; fin: string | null } } | null>(null);
  const [f, setF] = useState(vide);
  const [m, setM] = useState({ message: "", fin: "" });
  const charger = useCallback(async () => { const r = await appeler<NonNullable<typeof d>>("/api/backoffice/support?vue=annonces"); if (r.ok) setD(r.d); }, []);
  useEffect(() => { void charger(); }, [charger]);
  const agir = async (corps: object) => { const r = await appeler("/api/backoffice/support", corps); setMsg(r.d.message ?? r.d.error ?? ""); void charger(); return r.ok; };
  if (!d) return <LoadingState />;
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  return (
    <div className="space-y-3">
      <section className={`rounded border p-4 space-y-2 ${d.maintenance.active ? "border-blue-400 bg-blue-50" : "bg-white"}`}>
        <h3 className="font-semibold">Mode maintenance {d.maintenance.active ? "— ACTIF" : ""}</h3>
        <p className="text-xs text-slate-600">Passe tous les cabinets en lecture seule : ils consultent leurs données mais aucun enregistrement n&apos;est accepté. Un bandeau les prévient et la page de statut publique l&apos;affiche. À utiliser pour une opération sur la base ou une migration.</p>
        {d.maintenance.active ? <><p>{d.maintenance.message || "(sans message)"}{d.maintenance.fin ? ` — fin prévue ${dth(d.maintenance.fin)}` : ""}</p><button className="rounded bg-slate-900 px-3 py-1 text-white" onClick={() => void agir({ action: "maintenance", active: false })}>Lever la maintenance</button></>
          : <div className="flex flex-wrap gap-2"><input className="min-w-72 flex-1 rounded border p-1" placeholder="Message affiché aux cabinets" value={m.message} onChange={(e) => setM({ ...m, message: e.target.value })} /><label className="text-xs">Fin prévue <input type="datetime-local" className="rounded border p-1" value={m.fin} onChange={(e) => setM({ ...m, fin: e.target.value })} /></label><button className="rounded bg-blue-700 px-3 py-1 text-white" onClick={async () => { if ((await confirmer("Passer toute la plateforme en lecture seule ?"))) void agir({ action: "maintenance", active: true, message: m.message, fin: iso(m.fin) }); }}>Activer la maintenance</button></div>}
      </section>

      <section className="rounded border bg-white p-4 space-y-2">
        <h3 className="font-semibold">{f.id ? "Modifier l'annonce" : "Nouvelle annonce"}</h3>
        <div className="flex flex-wrap gap-2">
          <select className="rounded border p-1" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="INFO">Information</option><option value="NOUVEAUTE">Nouveauté</option><option value="MAINTENANCE">Maintenance programmée</option><option value="INCIDENT">Incident</option></select>
          <select className="rounded border p-1" value={f.cible} onChange={(e) => setF({ ...f, cible: e.target.value })}><option value="TOUS">Tous les cabinets</option><option value="ESSAIS">Cabinets en essai</option><option value="GRATUIT">Offre Gratuit</option><option value="PAYANTS">Cabinets payants</option><option value="CABINET">Un cabinet</option></select>
          {f.cible === "CABINET" && <input className="w-64 rounded border p-1 font-mono" placeholder="Identifiant du cabinet" value={f.cabinetCible} onChange={(e) => setF({ ...f, cabinetCible: e.target.value.trim() })} />}
          <label className="text-xs">Jusqu&apos;au <input type="datetime-local" className="rounded border p-1" value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></label>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={f.publique} onChange={(e) => setF({ ...f, publique: e.target.checked })} /> sur la page de statut publique</label>
        </div>
        <input className="w-full rounded border p-1.5" placeholder="Titre" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} />
        <textarea className="h-20 w-full rounded border p-2" placeholder="Message" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
        <div className="flex gap-2"><button className="rounded bg-slate-900 px-3 py-1 text-white" onClick={async () => { if (await agir({ action: "annonce", id: f.id || undefined, titre: f.titre, message: f.message, type: f.type, cible: f.cible, cabinetCible: f.cible === "CABINET" ? f.cabinetCible : null, fin: iso(f.fin), active: f.active, publique: f.publique })) setF(vide); }}>{f.id ? "Enregistrer" : "Publier"}</button>{f.id && <button className="underline" onClick={() => setF(vide)}>Annuler</button>}</div>
      </section>

      <section className="rounded border bg-white p-4">
        <h3 className="mb-2 font-semibold">Annonces</h3>
        <table className="w-full text-xs"><tbody>{d.annonces.map((a) => <tr key={a.id} className="border-t align-top"><td className="py-1.5">{dt(a.debut)}{a.fin ? ` → ${dt(a.fin)}` : ""}</td><td>{a.type.toLowerCase()}{a.statutIncident ? ` (${a.statutIncident.toLowerCase().replace("_", " ")})` : ""}</td><td><b>{a.titre}</b><div className="text-slate-500">{a.message}</div>{a.suivi?.map((s, i) => <div key={i} className="text-slate-500">· {dth(s.date)} {s.texte}</div>)}</td><td>{a.cible.toLowerCase()}{a.publique ? " · public" : ""}</td><td>{a.active ? "active" : "retirée"}</td>
          <td className="space-x-2 whitespace-nowrap"><button className="underline" onClick={() => setF({ id: a.id, titre: a.titre, message: a.message, type: a.type, cible: a.cible, cabinetCible: a.cabinetCible ?? "", fin: a.fin ? a.fin.slice(0, 16) : "", active: a.active, publique: a.publique })}>modifier</button>
            <button className="underline" onClick={() => void agir({ action: "annonce", id: a.id, titre: a.titre, message: a.message, type: a.type, cible: a.cible, cabinetCible: a.cabinetCible, debut: a.debut, fin: a.fin, active: !a.active, publique: a.publique, statutIncident: a.statutIncident })}>{a.active ? "retirer" : "réactiver"}</button>
            {a.type === "INCIDENT" && a.statutIncident !== "RESOLU" && <button className="underline" onClick={async () => { const t = prompt("Point de situation (visible des cabinets) :"); if (!t) return; const statut = (await confirmer("L'incident est-il résolu ? (OK = résolu, Annuler = toujours en cours)")) ? "RESOLU" : "SURVEILLANCE"; void agir({ action: "suivi", id: a.id, texte: t, statutIncident: statut }); }}>point de situation</button>}</td></tr>)}{!d.annonces.length && <tr><td className="text-slate-500">Aucune annonce.</td></tr>}</tbody></table>
        <p className="mt-2 text-xs text-slate-500">Page de statut publique : <a className="underline" href="/statut" target="_blank" rel="noreferrer">/statut</a></p>
      </section>
    </div>
  );
}

function Avis() {
  type A = { nps: { score: number | null; promoteurs: number; passifs: number; detracteurs: number }; npsTotal: { score: number | null }; satisfactionSupport: number | null; notesSupport: number; avis: { id: string; cabinet: string; note: number; commentaire: string | null; createdAt: string }[] };
  const [d, setD] = useState<A | null>(null);
  useEffect(() => { void appeler<A>("/api/backoffice/support?vue=avis").then((r) => r.ok && setD(r.d)); }, []);
  if (!d) return <LoadingState />;
  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-4">{[["NPS (90 jours)", d.nps.score ?? "—", `${d.nps.promoteurs} promoteurs, ${d.nps.passifs} passifs, ${d.nps.detracteurs} détracteurs`], ["NPS (depuis le début)", d.npsTotal.score ?? "—", "de −100 à +100"], ["Satisfaction support", d.satisfactionSupport === null ? "—" : `${d.satisfactionSupport}/5`, `${d.notesSupport} ticket(s) noté(s)`], ["Avis reçus", d.avis.length, "administrateurs des cabinets"]].map(([t, v, s]) => <div key={t as string} className="rounded-xl border bg-white p-3"><div className="text-xs text-slate-500">{t}</div><div className="text-2xl font-bold">{v}</div><div className="text-xs text-slate-500">{s}</div></div>)}</div>
      <p className="text-xs text-slate-600">La question « Recommanderiez-vous Cabinet 360 à un confrère ? » est posée aux administrateurs après 30 jours d&apos;utilisation, puis tous les 6 mois.</p>
      <section className="rounded border bg-white p-4"><table className="w-full text-xs"><tbody>{d.avis.map((a) => <tr key={a.id} className="border-t"><td className="py-1">{dt(a.createdAt)}</td><td>{a.cabinet}</td><td className={a.note >= 9 ? "font-bold text-emerald-700" : a.note <= 6 ? "font-bold text-red-700" : ""}>{a.note}/10</td><td>{a.commentaire}</td></tr>)}{!d.avis.length && <tr><td className="text-slate-500">Aucun avis pour l&apos;instant.</td></tr>}</tbody></table></section>
    </div>
  );
}
