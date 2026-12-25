"use client";

import { useEffect, useState } from "react";

type G = { id: string; nom: string; societes: { id: string; nom: string }[] };

/** Bascule rapide entre les sociétés du groupe auquel appartient le dossier ouvert. */
export default function SelecteurGroupe({ clientId, ouvrir }: { clientId: string; ouvrir: (id: string) => void }) {
  const [groupes, setGroupes] = useState<G[]>([]);
  useEffect(() => { if (!clientId) return; fetch(`/api/compta/groupes?clientId=${clientId}`).then((r) => (r.ok ? r.json() : { groupes: [] })).then((d) => setGroupes(d.groupes ?? [])).catch(() => setGroupes([])); }, [clientId]);
  return (
    <div className="flex flex-wrap gap-2 items-center text-xs">
      {groupes.map((g) => <span key={g.id} className="flex flex-wrap gap-1 items-center"><a className="font-semibold underline" href={`/comptabilite/journal/groupes?groupe=${g.id}`}>Groupe {g.nom}</a> :{g.societes.map((s) => <button key={s.id} onClick={() => ouvrir(s.id)} className={`px-2 py-0.5 rounded-full border ${s.id === clientId ? "bg-emerald-600 text-white border-emerald-600" : "border-slate-300"}`}>{s.nom}</button>)}</span>)}
      <a className="underline text-slate-500" href="/comptabilite/journal/groupes">{groupes.length ? "gérer les groupes" : "Multisociété : regrouper des sociétés"}</a>
    </div>
  );
}
