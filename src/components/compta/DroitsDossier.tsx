"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, type Message } from "./commun";

type Droits = { saisie: string[]; validation: string[]; cloture: string[]; separationTaches: boolean; validationDeuxNiveaux: boolean };
type Membre = { id: string; nom: string; email: string; role: string };
const ACTIONS: [keyof Omit<Droits, "separationTaches" | "validationDeuxNiveaux">, string][] = [["saisie", "Saisir"], ["validation", "Valider"], ["cloture", "Verrouiller et clôturer"]];

/** Droits par dossier : aucune case cochée dans une colonne = la règle par rôle s'applique. */
export default function DroitsDossier({ clientId, signaler }: { clientId: string; signaler: (m: Message) => void }) {
  const [d, setD] = useState<Droits | null>(null);
  const [equipe, setEquipe] = useState<Membre[]>([]);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/droits?clientId=${clientId}`, signaler); if (r) { setD(r.droits); setEquipe(r.equipe); } }, [clientId, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return null;
  const basculer = (a: keyof Omit<Droits, "separationTaches" | "validationDeuxNiveaux">, id: string) => setD({ ...d, [a]: d[a].includes(id) ? d[a].filter((x) => x !== id) : [...d[a], id] });
  return (
    <div className="rounded border border-slate-200 p-3 text-sm space-y-2">
      <h3 className="font-semibold">Droits sur ce dossier</h3>
      <p className="text-xs text-slate-500">Une colonne sans aucune case cochée laisse s&apos;appliquer la règle par rôle (l&apos;assistant saisit sans valider, l&apos;expert clôture…). Dès qu&apos;une case est cochée, seules les personnes cochées peuvent faire l&apos;action. Un administrateur garde toujours la main.</p>
      <table className="text-xs"><thead><tr className="text-left text-slate-500"><th className="pr-4">Personne</th>{ACTIONS.map(([, l]) => <th key={l} className="px-2">{l}</th>)}</tr></thead>
        <tbody>{equipe.map((m) => <tr key={m.id} className="border-t border-slate-100"><td className="pr-4">{m.nom || m.email} <span className="text-slate-400">({m.role.toLowerCase()})</span></td>{ACTIONS.map(([a]) => <td key={a} className="px-2 text-center"><input type="checkbox" checked={d[a].includes(m.id)} onChange={() => basculer(a, m.id)} /></td>)}</tr>)}</tbody></table>
      <label className="flex items-center gap-1"><input type="checkbox" checked={d.separationTaches} onChange={(e) => setD({ ...d, separationTaches: e.target.checked })} />Séparation des tâches : une écriture est validée par une autre personne que son auteur</label>
      <label className="flex items-center gap-1"><input type="checkbox" checked={!!d.validationDeuxNiveaux} onChange={(e) => setD({ ...d, validationDeuxNiveaux: e.target.checked })} />Validation à deux niveaux : les collaborateurs et assistants soumettent leurs brouillons, seul un expert (ou un administrateur) valide ou renvoie avec un motif</label>
      <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={async () => { const r = await appelApi("/api/compta/droits", signaler, { method: "PUT", body: JSON.stringify({ clientId, ...d }) }); if (r) signaler({ ok: true, texte: "Droits du dossier enregistrés." }); }}>Enregistrer les droits</button>
    </div>
  );
}
