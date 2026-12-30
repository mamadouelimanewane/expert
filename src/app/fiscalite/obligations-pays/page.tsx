"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, fcfa, Pastille, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type Integree = { id: string; titre: string; description: string; categorie: string; jourEcheance: number; periodicite: string; reference: string };
type Ajout = { id: string; titre: string; categorie: string; periodicite: string; jourEcheance: number; moisEcheance: number | null; reference: string };
type Reponse = { pays: string; listePays: { code: string; nom: string; zone: string }[]; integrees: Integree[]; ajouts: Ajout[]; tva: { tauxNormal_pct: number; tauxReduit_pct?: number; seuilAssujettissement_XOF: number; periodiciteDeclaration: string; particularites: string } | null };
const PER: Record<string, string> = { MENSUELLE: "Mensuelle", TRIMESTRIELLE: "Trimestrielle", ANNUELLE: "Annuelle" };

export default function ObligationsPaysPage() {
  const [pays, setPays] = useState("SN");
  const [d, setD] = useState<Reponse | null>(null);
  const [n, setN] = useState({ titre: "", categorie: "TVA", periodicite: "MENSUELLE", jourEcheance: 15, moisEcheance: 4, reference: "" });
  const charger = useCallback(() => { appel<Reponse>(`/api/fiscalite/obligations-pays?pays=${pays}`).then(setD).catch((e) => toast.error(e.message)); }, [pays]);
  useEffect(() => { charger(); }, [charger]);
  const ajouter = async () => { try { await appel("/api/fiscalite/obligations-pays", { method: "POST", body: JSON.stringify({ ...n, pays, moisEcheance: n.periodicite === "ANNUELLE" ? n.moisEcheance : null }) }); setN({ ...n, titre: "", reference: "" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  const supprimer = async (id: string) => { if (!window.confirm("Supprimer cette obligation ?")) return; try { await appel(`/api/fiscalite/obligations-pays/${id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Fiscalité" titre="Obligations par pays" description="Le référentiel intégré, avec le texte de référence de chaque obligation, et les obligations que le cabinet ajoute pour couvrir un pays ou un régime particulier. Les ajouts doivent citer leur texte ; ils restent sous la responsabilité du cabinet." />
      <div className="apix-card mb-4 p-4"><label className="block max-w-sm text-sm font-medium">Pays<select className={champ} value={pays} onChange={(e) => setPays(e.target.value)}>{d.listePays.map((p) => <option key={p.code} value={p.code}>{p.nom} ({p.zone})</option>)}</select></label></div>
      {d.tva ? <div className="apix-card mb-4 p-4 text-sm"><p className="font-semibold">TVA</p><p>Taux normal {d.tva.tauxNormal_pct} %{d.tva.tauxReduit_pct ? `, taux réduit ${d.tva.tauxReduit_pct} %` : ""} · seuil d&apos;assujettissement {fcfa(d.tva.seuilAssujettissement_XOF)} · déclaration {d.tva.periodiciteDeclaration.toLowerCase()}</p><p className="text-xs text-muted-foreground">{d.tva.particularites}</p></div> : <p className="mb-4 text-sm text-muted-foreground">Pas de référentiel de TVA intégré pour ce pays : ajoutez l&apos;obligation ci-dessous.</p>}
      <h2 className="mb-2 font-semibold">Référentiel intégré</h2>
      {d.integrees.length === 0 ? <Vide>Aucune obligation intégrée pour ce pays.</Vide> : <div className="apix-card mb-6 divide-y divide-border">{d.integrees.map((o) => <div key={o.id} className="p-3 text-sm"><p className="font-medium">{o.titre} <Pastille>{o.categorie}</Pastille> <Pastille ton="bleu">{PER[o.periodicite]} · le {o.jourEcheance}</Pastille></p><p className="text-xs text-muted-foreground">{o.description} — {o.reference}</p></div>)}</div>}
      <h2 className="mb-2 font-semibold">Ajouts du cabinet</h2>
      <div className="apix-card mb-3 grid gap-2 p-4 md:grid-cols-6">
        <input className={`${champ} md:col-span-2`} value={n.titre} onChange={(e) => setN({ ...n, titre: e.target.value })} placeholder="Intitulé" />
        <select className={champ} value={n.categorie} onChange={(e) => setN({ ...n, categorie: e.target.value })}>{["TVA", "IS", "SOCIAL", "BIC", "RAS", "AUTRE"].map((c) => <option key={c}>{c}</option>)}</select>
        <select className={champ} value={n.periodicite} onChange={(e) => setN({ ...n, periodicite: e.target.value })}>{Object.entries(PER).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="number" min={1} max={31} className={champ} value={n.jourEcheance} onChange={(e) => setN({ ...n, jourEcheance: Number(e.target.value) })} title="Jour d'échéance" />
        {n.periodicite === "ANNUELLE" ? <input type="number" min={1} max={12} className={champ} value={n.moisEcheance} onChange={(e) => setN({ ...n, moisEcheance: Number(e.target.value) })} title="Mois d'échéance" /> : <span />}
        <input className={`${champ} md:col-span-5`} value={n.reference} onChange={(e) => setN({ ...n, reference: e.target.value })} placeholder="Texte de référence (article du code, arrêté, circulaire)" />
        <button disabled={n.titre.length < 3 || n.reference.length < 3} onClick={ajouter} className="apix-btn rounded-lg px-3 py-2 text-sm">Ajouter</button>
      </div>
      {d.ajouts.length === 0 ? <Vide>Aucun ajout.</Vide> : <div className="apix-card divide-y divide-border">{d.ajouts.map((o) => <div key={o.id} className="flex items-center justify-between p-3 text-sm"><span><span className="font-medium">{o.titre}</span> <Pastille>{o.categorie}</Pastille> <Pastille ton="bleu">{PER[o.periodicite]} · le {o.jourEcheance}{o.moisEcheance ? `/${o.moisEcheance}` : ""}</Pastille><span className="block text-xs text-muted-foreground">{o.reference}</span></span><button onClick={() => supprimer(o.id)} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>)}</div>}
    </div>
  );
}
