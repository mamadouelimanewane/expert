"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Plus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Sources, Vide, type Ton } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

// Registre confidentiel de la révélation des faits délictueux au ministère public (Acte uniforme, article 716).

type Fait = { id: string; clientId: string; client: string; decouvertLe: string; faits: string; qualification: string | null; analyse: Record<string, string> | null; statut: string; motifDecision: string | null; destinataire: string | null; revelLe: string | null; reference: string | null; orientation: { orientation: string; texte: string } };
type Reponse = { questions: readonly { cle: string; libelle: string }[]; sources: { libelle: string; url: string }[]; mandats: { clientId: string; client: string }[]; faits: Fait[] };
const STATUT: Record<string, [string, Ton]> = { A_ANALYSER: ["À analyser", "ambre"], A_REVELER: ["À révéler", "rouge"], NON_REVELE: ["Non révélé (motivé)", "gris"], REVELE: ["Révélé", "vert"] };

export default function RevelationsPage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState("");
  const [n, setN] = useState<{ clientId: string; decouvertLe: string; faits: string; qualification: string } | null>(null);
  const charger = useCallback(() => { fetch("/api/cac/revelations").then(async (r) => { const j = await r.json(); if (!r.ok) setErreur(j.error || "Accès refusé."); else setD(j); }).catch(() => setErreur("Connexion impossible.")); }, []);
  useEffect(() => { charger(); }, [charger]);
  const creer = async () => {
    if (!n) return;
    try { await appel("/api/cac/revelations", { method: "POST", body: JSON.stringify(n) }); setN(null); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const maj = async (id: string, corps: Record<string, unknown>) => {
    try { await appel(`/api/cac/revelations/${id}`, { method: "PUT", body: JSON.stringify(corps) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Commissariat aux comptes · confidentiel"
        titre="Révélation des faits délictueux"
        description="Le commissaire aux comptes révèle au ministère public les faits délictueux dont il a connaissance dans l'exercice de sa mission ; l'abstention délibérée est pénalement sanctionnée. Ce registre documente l'analyse, la décision motivée et la révélation. Il est réservé aux experts et administrateurs du cabinet."
        actions={d && <button type="button" className="apix-btn inline-flex items-center gap-1" onClick={() => setN({ clientId: "", decouvertLe: new Date().toISOString().slice(0, 10), faits: "", qualification: "" })}><Plus className="h-4 w-4" /> Nouveau fait</button>}
      />
      {erreur ? <Vide><span className="flex items-center gap-2"><Lock className="h-4 w-4" /> {erreur}</span></Vide> : !d ? <LoadingState label="Chargement…" /> : (
        <>
          {n && (
            <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-2">
              <label className="text-sm font-medium">Entité<select className={champ} value={n.clientId} onChange={(e) => setN({ ...n, clientId: e.target.value })}><option value="">Choisir…</option>{d.mandats.map((m) => <option key={m.clientId} value={m.clientId}>{m.client}</option>)}</select></label>
              <label className="text-sm font-medium">Découvert le<input type="date" className={champ} value={n.decouvertLe} onChange={(e) => setN({ ...n, decouvertLe: e.target.value })} /></label>
              <label className="text-sm font-medium md:col-span-2">Faits<textarea className={champ} rows={3} value={n.faits} onChange={(e) => setN({ ...n, faits: e.target.value })} /></label>
              <label className="text-sm font-medium md:col-span-2">Qualification envisagée (facultatif)<input className={champ} value={n.qualification} onChange={(e) => setN({ ...n, qualification: e.target.value })} placeholder="ex. abus de biens sociaux, faux en écriture" /></label>
              <div className="flex gap-2"><button type="button" className="apix-btn" disabled={!n.clientId || !n.faits.trim()} onClick={creer}>Enregistrer</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setN(null)}>Annuler</button></div>
            </div>
          )}
          {d.faits.length === 0 ? <Vide>Aucun fait enregistré.</Vide> : d.faits.map((f) => (
            <section key={f.id} className="apix-card mb-4 space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h2 className="font-semibold">{f.client}</h2><p className="text-xs text-muted-foreground">Découvert le {dateFr(f.decouvertLe)}{f.qualification ? ` · ${f.qualification}` : ""}</p></div>
                <Pastille ton={STATUT[f.statut]?.[1] ?? "gris"}>{STATUT[f.statut]?.[0] ?? f.statut}</Pastille>
              </div>
              <p className="text-sm">{f.faits}</p>
              <div className="grid gap-2 md:grid-cols-2">{d.questions.map((q) => (
                <label key={q.cle} className="flex items-start justify-between gap-2 rounded-lg border border-border p-2 text-xs"><span>{q.libelle}</span>
                  <select aria-label={q.libelle} className="rounded-md border border-border bg-background px-1 py-0.5" value={f.analyse?.[q.cle] ?? ""} onChange={(e) => maj(f.id, { analyse: { [q.cle]: e.target.value } })}><option value="">—</option><option value="OUI">Oui</option><option value="NON">Non</option></select></label>
              ))}</div>
              <p className={`rounded-lg p-3 text-sm ${f.orientation.orientation === "REVELER" ? "bg-rose-50 text-rose-900 dark:bg-rose-900/20 dark:text-rose-100" : "bg-muted/60"}`}>{f.orientation.texte}</p>
              <div className="grid gap-2 md:grid-cols-4">
                <label className="text-xs font-medium">Décision<select className={champ} value={f.statut} onChange={(e) => { const s = e.target.value; if (s === "NON_REVELE" && !f.motifDecision) { const m = prompt("Motivez la décision de ne pas révéler :"); if (m) maj(f.id, { statut: s, motifDecision: m }); } else if (s === "REVELE" && !f.revelLe) maj(f.id, { statut: s, revelLe: new Date().toISOString().slice(0, 10) }); else maj(f.id, { statut: s }); }}>{Object.entries(STATUT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
                <label className="text-xs font-medium">Destinataire<input className={champ} defaultValue={f.destinataire ?? ""} placeholder="Procureur de la République près le tribunal de…" onBlur={(e) => e.target.value !== (f.destinataire ?? "") && maj(f.id, { destinataire: e.target.value })} /></label>
                <label className="text-xs font-medium">Révélé le<input type="date" className={champ} defaultValue={f.revelLe?.slice(0, 10) ?? ""} onBlur={(e) => maj(f.id, { revelLe: e.target.value || null })} /></label>
                <label className="text-xs font-medium">Référence du courrier<input className={champ} defaultValue={f.reference ?? ""} onBlur={(e) => e.target.value !== (f.reference ?? "") && maj(f.id, { reference: e.target.value })} /></label>
                <label className="text-xs font-medium md:col-span-4">Motivation de la décision<textarea className={champ} rows={2} defaultValue={f.motifDecision ?? ""} onBlur={(e) => e.target.value !== (f.motifDecision ?? "") && maj(f.id, { motifDecision: e.target.value })} /></label>
              </div>
            </section>
          ))}
          <Sources sources={d.sources} />
        </>
      )}
    </div>
  );
}
