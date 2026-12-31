"use client";

import { useState } from "react";
import { Layers, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { champ, Pastille, SelecteurClient, Vide } from "@/components/financement/ui";
import { useCollection } from "@/components/travail/collection";
import { avancement, PACKS } from "@/lib/secteurs/packs";

type Rep = { reponse: "OUI" | "PARTIEL" | "NON" | "NA"; commentaire?: string };
type Revue = { pack: string; exercice: number; reponses: Record<string, Rep> | null; synthese: string | null };
const CHOIX: [Rep["reponse"], string][] = [["OUI", "Conforme"], ["PARTIEL", "Partiel"], ["NON", "Non conforme"], ["NA", "Sans objet"]];

export default function PacksSectorielsPage() {
  const [packCle, setPackCle] = useState(PACKS[0].cle);
  const pack = PACKS.find((p) => p.cle === packCle)!;
  const { d, creer, maj, supprimer } = useCollection<Revue>("/api/secteurs/revues", { pack: packCle });
  const [clientId, setClientId] = useState("");
  const [exercice, setExercice] = useState(new Date().getFullYear() - 1);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const revue = d?.elements.find((e) => e.id === ouverte) ?? null;

  const repondre = (id: string, r: Rep) => { if (revue) void maj(revue.id, { reponses: { ...(revue.reponses ?? {}), [id]: r } }); };
  const themes = [...new Set(pack.points.map((pt) => pt.theme))];

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <EnTetePage surtitre="Secteurs réglementés" titre="Packs sectoriels" description="Diligences propres aux secteurs à réglementation particulière, à cocher dossier par dossier. Le contenu est qualitatif : les taux, seuils et ratios prudentiels se reprennent de la source officielle en vigueur, que chaque point indique." />
      <div className="flex flex-wrap gap-2">
        {PACKS.map((p) => <button key={p.cle} type="button" onClick={() => { setPackCle(p.cle); setOuverte(null); }} className={`rounded-full border px-3 py-1 text-sm ${p.cle === packCle ? "border-primary bg-primary/10" : "border-border"}`}>{p.titre}</button>)}
      </div>

      <section className="apix-card space-y-2 p-4 text-sm">
        <h2 className="flex items-center gap-2 font-semibold"><Layers className="h-4 w-4" />{pack.titre}</h2>
        <p className="text-muted-foreground">{pack.perimetre}</p>
        <p className="font-medium">Textes de référence (à consulter dans leur version en vigueur)</p>
        <ul className="list-disc pl-5">{pack.referentiels.map((r) => <li key={r.libelle}>{r.url ? <a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.libelle}</a> : r.libelle}</li>)}</ul>
        <p className="text-xs text-amber-700 dark:text-amber-300">Références validées provisoirement : à confirmer par l&apos;expert pour le pays et l&apos;exercice du dossier.</p>
      </section>

      <section className="apix-card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-64 flex-1"><SelecteurClient clients={d?.clients ?? []} valeur={clientId} onChange={setClientId} /></div>
        <label className="text-sm">Exercice<input type="number" className={`${champ} w-28`} value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        <button type="button" disabled={!clientId} onClick={async () => { const id = await creer({ clientId, pack: packCle, exercice }); if (id) setOuverte(id); }} className="apix-btn rounded-lg px-4 py-2 text-sm disabled:opacity-50">Nouvelle revue</button>
      </section>

      {!d?.elements.length ? <Vide>Aucune revue pour ce pack.</Vide> : (
        <div className="grid gap-2 md:grid-cols-2">
          {d.elements.map((e) => { const a = avancement(pack, e.reponses ?? {}); return (
            <div key={e.id} className={`apix-card flex items-center justify-between p-3 text-sm ${e.id === ouverte ? "ring-2 ring-primary" : ""}`}>
              <button type="button" className="text-left" onClick={() => setOuverte(e.id)}><span className="font-medium">{e.client}</span> · {e.exercice}<br /><span className="text-xs text-muted-foreground">{a.faits}/{a.total} points revus</span></button>
              <div className="flex items-center gap-2">{a.anomalies > 0 && <Pastille ton="rouge">{a.anomalies} à traiter</Pastille>}<button type="button" aria-label="Supprimer" onClick={() => void supprimer(e.id, "Supprimer cette revue ?")}><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
            </div>); })}
        </div>
      )}

      {revue && (
        <section key={revue.id} className="apix-card space-y-4 p-4 text-sm">
          <h2 className="font-semibold">{revue.client} — exercice {revue.exercice}</h2>
          {themes.map((t) => (
            <div key={t}>
              <h3 className="mb-1 text-xs font-semibold uppercase text-muted-foreground">{t}</h3>
              {pack.points.filter((pt) => pt.theme === t).map((pt) => { const r = revue.reponses?.[pt.id]; return (
                <div key={pt.id} className="border-t border-border py-2">
                  <p>{pt.libelle}{pt.reference && <span className="text-xs text-muted-foreground"> — {pt.reference}</span>}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {CHOIX.map(([v, l]) => <button key={v} type="button" onClick={() => repondre(pt.id, { reponse: v, commentaire: r?.commentaire })} className={`rounded border px-2 py-0.5 text-xs ${r?.reponse === v ? "border-primary bg-primary/10" : "border-border"}`}>{l}</button>)}
                    <input className={`${champ} mt-0 flex-1`} defaultValue={r?.commentaire ?? ""} placeholder="Commentaire, référence de la pièce" onBlur={(e) => { if (e.target.value !== (r?.commentaire ?? "")) repondre(pt.id, { reponse: r?.reponse ?? "PARTIEL", commentaire: e.target.value }); }} />
                  </div>
                </div>); })}
            </div>
          ))}
          <label className="block font-medium">Synthèse de l&apos;expert<textarea className={champ} rows={4} defaultValue={revue.synthese ?? ""} onBlur={(e) => void maj(revue.id, { synthese: e.target.value }, "Synthèse enregistrée.")} /></label>
        </section>
      )}
    </div>
  );
}
