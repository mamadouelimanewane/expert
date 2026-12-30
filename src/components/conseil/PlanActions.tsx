"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { appel, champ, dateFr, Pastille, Vide } from "@/components/financement/ui";
import { LIBELLE_SOURCE, STATUTS_RECO } from "@/lib/conseil/recommandations-schema";
import { toast } from "@/lib/toast";

// Plan d'actions réutilisable : recommandations d'un client (ou de tous), filtrées par source.
export type Reco = { id: string; client: string; clientId: string; source: string; constat: string; recommandation: string; responsable: string | null; echeance: string | null; statut: string; priorite: string | null; visiblePortail: boolean; commentaireClient: string | null; majClientLe: string | null; enRetard: boolean; suivi: string | null };

export function PlanActions({ clientId, sources, sourceCreation, titre = "Plan d'actions", partage = true }: { clientId: string; sources: string[]; sourceCreation: string; titre?: string; partage?: boolean }) {
  const [recos, setRecos] = useState<Reco[] | null>(null);
  const [n, setN] = useState({ constat: "", recommandation: "", responsable: "", echeance: "", priorite: "MOYENNE" });
  const cleSources = sources.join(",");
  const charger = useCallback(() => { appel<{ recommandations: Reco[] }>(`/api/conseil/recommandations?source=${cleSources}${clientId ? `&clientId=${clientId}` : ""}`).then((r) => setRecos(r.recommandations)).catch((e) => toast.error(e.message)); }, [clientId, cleSources]);
  useEffect(() => { charger(); }, [charger]);
  const maj = async (id: string, data: object) => { try { await appel(`/api/conseil/recommandations/${id}`, { method: "PUT", body: JSON.stringify(data) }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const ajouter = async () => {
    if (!clientId) return toast.error("Choisissez le client.");
    try { await appel("/api/conseil/recommandations", { method: "POST", body: JSON.stringify({ clientId, source: sourceCreation, ...n, responsable: n.responsable || null, echeance: n.echeance || null }) }); setN({ constat: "", recommandation: "", responsable: "", echeance: "", priorite: "MOYENNE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };
  const supprimer = async (id: string) => { if (!window.confirm("Supprimer cette recommandation ?")) return; try { await appel(`/api/conseil/recommandations/${id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  if (!recos) return null;
  const faites = recos.filter((r) => r.statut === "MISE_EN_OEUVRE").length, actives = recos.filter((r) => r.statut !== "ABANDONNEE").length;
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{titre}</h2>{actives > 0 && <Pastille ton={faites === actives ? "vert" : "bleu"}>{faites}/{actives} mises en œuvre ({Math.round((faites / actives) * 100)} %)</Pastille>}</div>
      {clientId && (
        <div className="apix-card grid gap-2 p-4 md:grid-cols-2">
          <textarea className={champ} rows={2} value={n.constat} onChange={(e) => setN({ ...n, constat: e.target.value })} placeholder="Constat" />
          <textarea className={champ} rows={2} value={n.recommandation} onChange={(e) => setN({ ...n, recommandation: e.target.value })} placeholder="Recommandation / action" />
          <div className="grid grid-cols-3 gap-2 md:col-span-2"><input className={champ} value={n.responsable} onChange={(e) => setN({ ...n, responsable: e.target.value })} placeholder="Responsable chez le client" /><input type="date" className={champ} value={n.echeance} onChange={(e) => setN({ ...n, echeance: e.target.value })} /><select className={champ} value={n.priorite} onChange={(e) => setN({ ...n, priorite: e.target.value })}><option value="HAUTE">Priorité haute</option><option value="MOYENNE">Priorité moyenne</option><option value="BASSE">Priorité basse</option></select></div>
          <button disabled={n.constat.length < 3 || n.recommandation.length < 3} onClick={ajouter} className="apix-btn inline-flex items-center gap-1 justify-self-start rounded-lg px-3 py-1.5 text-sm"><Plus className="h-4 w-4" />Ajouter</button>
        </div>
      )}
      {recos.length === 0 ? <Vide>Aucune recommandation.</Vide> : recos.map((r) => (
        <div key={r.id} className={`apix-card p-3 text-sm ${r.statut === "ABANDONNEE" ? "opacity-50" : ""}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0"><p className="font-medium">{r.recommandation}</p><p className="text-xs text-muted-foreground">{!clientId && `${r.client} · `}{LIBELLE_SOURCE[r.source] ?? r.source} · {r.constat}</p>
              {r.commentaireClient && <p className="mt-1 text-xs text-sky-700 dark:text-sky-300">Client{r.majClientLe ? ` (${dateFr(r.majClientLe)})` : ""} : {r.commentaireClient}</p>}</div>
            <div className="flex flex-wrap items-center gap-2">
              {r.priorite && <Pastille ton={r.priorite === "HAUTE" ? "rouge" : r.priorite === "MOYENNE" ? "ambre" : "gris"}>{r.priorite.toLowerCase()}</Pastille>}
              {r.echeance && <Pastille ton={r.enRetard ? "rouge" : "gris"}>{r.enRetard ? "en retard · " : ""}{dateFr(r.echeance)}</Pastille>}
              <select className="rounded-lg border border-border bg-background px-2 py-1 text-xs" value={r.statut} onChange={(e) => maj(r.id, { statut: e.target.value })}>{Object.entries(STATUTS_RECO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              {partage && <button onClick={() => maj(r.id, { visiblePortail: !r.visiblePortail })} title={r.visiblePortail ? "Visible sur le portail du client" : "Non partagée avec le client"} className="text-muted-foreground">{r.visiblePortail ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-4 w-4" />}</button>}
              <button onClick={() => supprimer(r.id)} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
