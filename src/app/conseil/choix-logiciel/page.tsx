"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { champ, fcfa, Pastille, SelecteurClient, Vide } from "@/components/financement/ui";
import { uid, useCollection } from "@/components/travail/collection";
import { classement, ETAPES_TYPES, EXIGENCES_TYPES, type Etape, type Exigence, type Solution } from "@/lib/conseil/logiciel";

type Projet = { titre: string; exigences: Exigence[] | null; solutions: Solution[] | null; planning: Etape[] | null };

export default function ChoixLogicielPage() {
  const [clientId, setClientId] = useState("");
  const { d, creer, maj, supprimer } = useCollection<Projet>("/api/conseil/logiciels", { clientId });
  const [ouvert, setOuvert] = useState<string | null>(null);
  useEffect(() => { if (d?.elements[0] && !ouvert) setOuvert(d.elements[0].id); }, [d, ouvert]);
  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  const nouveau = async () => { const id = await creer({ clientId, titre: "Choix du logiciel de gestion", exigences: EXIGENCES_TYPES.map((e) => ({ ...e, id: uid() })), solutions: [], planning: ETAPES_TYPES.map((etape) => ({ id: uid(), etape, debut: "", fin: "", responsable: "" })) }); if (id) setOuvert(id); };
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Conseil" titre="Choix d'un logiciel de gestion" description="Cahier des charges pondéré, notation des solutions comparées (de 0 à 5), coût sur trois ans et planning de déploiement. Une exigence éliminatoire notée sous 3 écarte la solution. Aucune solution n'est préremplie : saisissez celles que vous avez réellement étudiées." />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr] md:items-end"><SelecteurClient clients={d.clients} valeur={clientId} onChange={(id) => { setClientId(id); setOuvert(null); }} /><button disabled={!clientId} onClick={nouveau} className="apix-btn rounded-lg px-4 py-2 text-sm">Nouveau projet</button></div>
      {!clientId ? null : d.elements.length === 0 ? <Vide>Aucun projet pour ce client.</Vide> : d.elements.map((p) => ouvert === p.id ? <Editeur key={p.id} p={p} enregistrer={(x) => maj(p.id, x, "Projet enregistré.")} supprimer={() => supprimer(p.id)} /> : <button key={p.id} onClick={() => setOuvert(p.id)} className="apix-card mb-2 block w-full p-3 text-left text-sm">{p.titre}</button>)}
    </div>
  );
}

function Editeur({ p, enregistrer, supprimer }: { p: Projet & { id: string }; enregistrer: (x: object) => void; supprimer: () => void }) {
  const [titre, setTitre] = useState(p.titre);
  const [ex, setEx] = useState<Exigence[]>(p.exigences ?? []);
  const [so, setSo] = useState<Solution[]>(p.solutions ?? []);
  const [pl, setPl] = useState<Etape[]>(p.planning ?? []);
  const rang = classement(ex, so);
  const note = (sid: string, eid: string, v: number) => setSo(so.map((s) => (s.id === sid ? { ...s, notes: { ...s.notes, [eid]: v } } : s)));
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><input className={`${champ} font-semibold`} value={titre} onChange={(e) => setTitre(e.target.value)} /><button onClick={supprimer} aria-label="Supprimer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>
      {rang.length > 0 && <div className="grid gap-3 md:grid-cols-3">{rang.map((r, i) => <div key={r.id} className="apix-card p-4"><p className="font-semibold">{i + 1}. {r.nom || "Solution"}</p><p className="text-2xl font-bold tabular-nums">{r.score} / 100</p><p className="text-xs text-muted-foreground">Coût sur 3 ans : {fcfa(r.cout)}</p>{r.elimine.length > 0 && <Pastille ton="rouge">Éliminée : {r.elimine.join(", ")}</Pastille>}</div>)}</div>}
      <div className="apix-card overflow-x-auto p-4">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-1">Exigence</th><th className="p-1">Poids</th><th className="p-1">Élim.</th>{so.map((s) => <th key={s.id} className="p-1"><input className="w-28 rounded border border-border bg-background px-1" value={s.nom} placeholder="Solution" onChange={(e) => setSo(so.map((x) => (x.id === s.id ? { ...x, nom: e.target.value } : x)))} /><button onClick={() => setSo(so.filter((x) => x.id !== s.id))} className="ml-1" aria-label="Retirer"><Trash2 className="inline h-3 w-3" /></button></th>)}<th /></tr></thead>
          <tbody>
            {ex.map((e, i) => <tr key={e.id}><td className="p-1"><input className="w-full rounded border border-border bg-background px-1" value={e.libelle} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, libelle: x.target.value } : y)))} /></td><td className="p-1"><input type="number" min={0} max={5} className="w-14 rounded border border-border bg-background px-1" value={e.poids} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, poids: Number(x.target.value) } : y)))} /></td><td className="p-1"><input type="checkbox" checked={e.eliminatoire} onChange={(x) => setEx(ex.map((y, j) => (j === i ? { ...y, eliminatoire: x.target.checked } : y)))} /></td>{so.map((s) => <td key={s.id} className="p-1"><input type="number" min={0} max={5} className="w-14 rounded border border-border bg-background px-1" value={s.notes[e.id] ?? 0} onChange={(x) => note(s.id, e.id, Number(x.target.value))} /></td>)}<td><button onClick={() => setEx(ex.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-3 w-3 text-muted-foreground" /></button></td></tr>)}
            <tr><td className="p-1 text-xs text-muted-foreground">Licence annuelle</td><td /><td />{so.map((s) => <td key={s.id} className="p-1"><input type="number" className="w-28 rounded border border-border bg-background px-1" value={s.licenceAnnuelle} onChange={(e) => setSo(so.map((x) => (x.id === s.id ? { ...x, licenceAnnuelle: Number(e.target.value) } : x)))} /></td>)}</tr>
            <tr><td className="p-1 text-xs text-muted-foreground">Mise en place</td><td /><td />{so.map((s) => <td key={s.id} className="p-1"><input type="number" className="w-28 rounded border border-border bg-background px-1" value={s.miseEnPlace} onChange={(e) => setSo(so.map((x) => (x.id === s.id ? { ...x, miseEnPlace: Number(e.target.value) } : x)))} /></td>)}</tr>
          </tbody>
        </table>
        <div className="mt-2 flex gap-2"><button onClick={() => setEx([...ex, { id: uid(), categorie: "Autre", libelle: "", poids: 3, eliminatoire: false }])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Exigence</button><button onClick={() => setSo([...so, { id: uid(), nom: "", notes: {}, licenceAnnuelle: 0, miseEnPlace: 0, commentaire: "" }])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Solution</button></div>
      </div>
      <div className="apix-card p-4">
        <p className="mb-2 font-semibold">Planning de déploiement</p>
        {pl.map((e, i) => <div key={e.id} className="mb-1 grid gap-2 text-sm md:grid-cols-[2fr_1fr_1fr_1fr_auto]"><input className={champ} value={e.etape} onChange={(x) => setPl(pl.map((y, j) => (j === i ? { ...y, etape: x.target.value } : y)))} /><input type="date" className={champ} value={e.debut} onChange={(x) => setPl(pl.map((y, j) => (j === i ? { ...y, debut: x.target.value } : y)))} /><input type="date" className={champ} value={e.fin} onChange={(x) => setPl(pl.map((y, j) => (j === i ? { ...y, fin: x.target.value } : y)))} /><input className={champ} value={e.responsable} placeholder="Responsable" onChange={(x) => setPl(pl.map((y, j) => (j === i ? { ...y, responsable: x.target.value } : y)))} /><button onClick={() => setPl(pl.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div>)}
        <button onClick={() => setPl([...pl, { id: uid(), etape: "", debut: "", fin: "", responsable: "" }])} className="inline-flex items-center gap-1 text-sm text-primary"><Plus className="h-4 w-4" />Étape</button>
      </div>
      <button onClick={() => enregistrer({ titre, exigences: ex, solutions: so, planning: pl })} className="apix-btn rounded-lg px-4 py-2 text-sm">Enregistrer</button>
    </div>
  );
}
