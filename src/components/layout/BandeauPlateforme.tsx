"use client";

import { useEffect, useState } from "react";

type Annonce = { id: string; titre: string; message: string; type: string; statutIncident: string | null };
type D = { annonces: Annonce[]; maintenance: { message: string; fin: string | null } | null; demanderAvis: boolean };
const COULEUR: Record<string, string> = { INCIDENT: "bg-amber-50 border-amber-300 text-amber-900", MAINTENANCE: "bg-blue-50 border-blue-300 text-blue-900", NOUVEAUTE: "bg-emerald-50 border-emerald-300 text-emerald-900", INFO: "bg-slate-50 border-slate-300 text-slate-800" };

// Préférences d'affichage propres à ce navigateur (annonces masquées, avis reporté).
const lire = (cle: string): string | null => { try { return window.localStorage.getItem(cle); } catch { return null; } };
const ecrire = (cle: string, v: string) => { try { window.localStorage.setItem(cle, v); } catch { /* stockage indisponible */ } };

/** Annonces de la plateforme, maintenance en cours et demande d'avis, en tête de l'application. */
export function BandeauPlateforme() {
  const [d, setD] = useState<D | null>(null);
  const [masquees, setMasquees] = useState<string[]>([]);
  const [note, setNote] = useState<number | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [merci, setMerci] = useState(false);
  useEffect(() => {
    setMasquees(JSON.parse(lire("c360-annonces-masquees") ?? "[]"));
    fetch("/api/plateforme/bandeau").then(async (r) => { if (r.ok) setD(await r.json()); }).catch(() => undefined);
  }, []);
  if (!d) return null;
  const masquer = (id: string) => { const n = [...masquees, id].slice(-50); setMasquees(n); ecrire("c360-annonces-masquees", JSON.stringify(n)); };
  const reporte = Number(lire("c360-avis-reporte") ?? 0) > Date.now();
  const annonces = d.annonces.filter((a) => !masquees.includes(a.id) || (a.type === "INCIDENT" && a.statutIncident !== "RESOLU"));
  return (
    <div className="space-y-2 px-3 pt-3 sm:px-5 lg:px-8 print:hidden">
      {d.maintenance && <div className="rounded-lg border border-blue-300 bg-blue-50 p-3 text-sm text-blue-900"><b>Maintenance en cours.</b> {d.maintenance.message || "L'application est momentanément en lecture seule : vous pouvez consulter vos dossiers, l'enregistrement reprendra dans quelques minutes."}{d.maintenance.fin ? ` Fin prévue : ${new Date(d.maintenance.fin).toLocaleString("fr-FR")}.` : ""}</div>}
      {annonces.map((a) => <div key={a.id} className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${COULEUR[a.type] ?? COULEUR.INFO}`}>
        <div><b>{a.titre}</b> <span className="whitespace-pre-wrap">{a.message}</span>{a.type === "INCIDENT" && <> <a className="underline" href="/statut" target="_blank" rel="noreferrer">Suivre l&apos;incident</a></>}</div>
        {!(a.type === "INCIDENT" && a.statutIncident !== "RESOLU") && <button aria-label="Masquer" className="opacity-60 hover:opacity-100" onClick={() => masquer(a.id)}>×</button>}
      </div>)}
      {d.demanderAvis && !reporte && !merci && <div className="rounded-lg border border-slate-300 bg-white p-3 text-sm">
        <div className="mb-2 flex justify-between"><b>Recommanderiez-vous Cabinet 360 à un confrère ? (0 = pas du tout, 10 = certainement)</b><button className="text-xs underline" onClick={() => { ecrire("c360-avis-reporte", String(Date.now() + 14 * 86_400_000)); setMerci(true); }}>Plus tard</button></div>
        <div className="flex flex-wrap gap-1">{Array.from({ length: 11 }, (_, n) => <button key={n} onClick={() => setNote(n)} className={`h-8 w-8 rounded border ${note === n ? "bg-slate-900 text-white" : "bg-white"}`}>{n}</button>)}</div>
        {note !== null && <div className="mt-2 flex gap-2"><input className="flex-1 rounded border p-1.5" placeholder="Ce qui vous plaît ou ce qu'il faudrait améliorer (facultatif)" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} /><button className="rounded bg-slate-900 px-3 text-white" onClick={async () => { await fetch("/api/plateforme/bandeau", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note, commentaire: commentaire || undefined }) }).catch(() => undefined); setMerci(true); }}>Envoyer</button></div>}
      </div>}
    </div>
  );
}
