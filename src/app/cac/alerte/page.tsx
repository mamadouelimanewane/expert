"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Sources, Vide } from "@/components/financement/ui";
import type { EtapeAlerte, EtapeFaite, RegimeAlerte } from "@/lib/cac/obligations-legales";
import { toast } from "@/lib/toast";

// Procédure d'alerte du commissaire aux comptes (Acte uniforme, articles 150 et suivants).

type Procedure = { id: string; clientId: string; client: string; regime: RegimeAlerte; motif: string; statut: string; ouverteLe: string; etapes: EtapeFaite[] | null; etat: { suivante: EtapeAlerte | null; echeance: string | null; enRetard: boolean; avancement: number }; lettre: string };
type Reponse = { etapes: Record<RegimeAlerte, EtapeAlerte[]>; sources: { libelle: string; url: string }[]; mandats: { clientId: string; client: string; forme: string | null; regime: RegimeAlerte }[]; procedures: Procedure[] };
const auj = () => new Date().toISOString().slice(0, 10);

export default function AlertePage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [n, setN] = useState<{ clientId: string; motif: string } | null>(null);
  const [lettre, setLettre] = useState<string | null>(null);
  const charger = useCallback(() => { appel<Reponse>("/api/cac/alertes").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);
  const creer = async () => {
    if (!n) return;
    try { await appel("/api/cac/alertes", { method: "POST", body: JSON.stringify(n) }); setN(null); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const maj = async (id: string, corps: Record<string, unknown>) => {
    try { await appel(`/api/cac/alertes/${id}`, { method: "PUT", body: JSON.stringify(corps) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Commissariat aux comptes"
        titre="Procédure d'alerte"
        description="Quand des faits sont de nature à compromettre la continuité de l'exploitation, la procédure suit les étapes de l'Acte uniforme selon la forme de la société, avec les courriers et les délais. Chaque étape est datée ; l'écran signale l'échéance de la suivante. Le texte de l'Acte uniforme fait foi."
        actions={<button type="button" className="apix-btn inline-flex items-center gap-1" onClick={() => setN({ clientId: "", motif: "" })}><Plus className="h-4 w-4" /> Ouvrir une procédure</button>}
      />
      {n && d && (
        <div className="apix-card mb-6 space-y-3 p-5">
          <label className="block text-sm font-medium">Société<select className={champ} value={n.clientId} onChange={(e) => setN({ ...n, clientId: e.target.value })}><option value="">Choisir…</option>{d.mandats.map((m) => <option key={m.clientId} value={m.clientId}>{m.client} ({m.regime === "SA" ? "SA ou SAS" : m.forme || "autre forme"})</option>)}</select></label>
          <label className="block text-sm font-medium">Faits de nature à compromettre la continuité<textarea className={champ} rows={3} value={n.motif} onChange={(e) => setN({ ...n, motif: e.target.value })} /></label>
          <div className="flex gap-2"><button type="button" className="apix-btn" disabled={!n.clientId || !n.motif.trim()} onClick={creer}>Ouvrir</button><button type="button" className="text-sm text-muted-foreground" onClick={() => setN(null)}>Annuler</button></div>
        </div>
      )}
      {!d ? <LoadingState label="Chargement…" /> : d.procedures.length === 0 ? <Vide>Aucune procédure d&apos;alerte ouverte.</Vide> : d.procedures.map((p) => {
        const faites = new Map((p.etapes ?? []).map((e) => [e.cle, e]));
        return (
          <section key={p.id} className="apix-card mb-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-semibold">{p.client}</h2><p className="text-xs text-muted-foreground">{p.regime === "SA" ? "Société anonyme ou SAS" : "SARL ou autre société"} · ouverte le {dateFr(p.ouverteLe)}</p><p className="mt-1 text-sm">{p.motif}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <Pastille ton={p.statut === "EN_COURS" ? "ambre" : "gris"}>{p.statut === "EN_COURS" ? "En cours" : p.statut === "INTERROMPUE" ? "Interrompue" : "Clôturée"}</Pastille>
                {p.etat.echeance && p.statut === "EN_COURS" && <Pastille ton={p.etat.enRetard ? "rouge" : "bleu"}>Échéance {dateFr(p.etat.echeance)}</Pastille>}
                <button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => setLettre(lettre === p.id ? null : p.id)}>Lettre de demande d&apos;explications</button>
                {p.statut === "EN_COURS" ? <><button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => maj(p.id, { statut: "INTERROMPUE" })}>Interrompre (réponse satisfaisante)</button><button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => maj(p.id, { statut: "CLOTUREE" })}>Clôturer</button></> : <button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => maj(p.id, { statut: "EN_COURS" })}>Reprendre</button>}
              </div>
            </div>
            {lettre === p.id && (
              <div className="mt-3 rounded-lg bg-muted/40 p-3"><div className="mb-2 flex justify-end"><button type="button" className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs" onClick={() => navigator.clipboard.writeText(p.lettre).then(() => toast.success("Lettre copiée."))}><Copy className="h-3 w-3" /> Copier</button></div><pre className="whitespace-pre-wrap font-serif text-sm">{p.lettre}</pre></div>
            )}
            <ol className="mt-4 space-y-2">{d.etapes[p.regime].map((e, i) => {
              const f = faites.get(e.cle);
              return (
                <li key={e.cle} className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 text-sm ${f ? "border-emerald-300 bg-emerald-50/40 dark:bg-emerald-900/10" : p.etat.suivante?.cle === e.cle ? "border-primary" : "border-border"}`}>
                  <div className="min-w-0 max-w-2xl"><p className="font-medium">{i + 1}. {e.titre}</p><p className="text-xs text-muted-foreground">{e.detail}</p>{f?.note && <p className="mt-1 text-xs">{f.note}</p>}</div>
                  {f ? <span className="flex items-center gap-2 text-xs"><Check className="h-4 w-4 text-emerald-600" /> {dateFr(f.faiteLe)} <button type="button" className="text-muted-foreground hover:underline" onClick={() => maj(p.id, { annulerEtape: e.cle })}>annuler</button></span>
                    : p.statut === "EN_COURS" && <button type="button" className="rounded-lg border border-border px-2 py-1 text-xs" onClick={() => { const note = prompt("Note (référence du courrier, réponse reçue…) — facultatif") ?? undefined; maj(p.id, { etape: { cle: e.cle, faiteLe: auj(), note: note || undefined } }); }}>Fait aujourd&apos;hui</button>}
                </li>
              );
            })}</ol>
          </section>
        );
      })}
      <Sources sources={d?.sources ?? []} />
    </div>
  );
}
