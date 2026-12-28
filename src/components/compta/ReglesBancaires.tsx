"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, type Message } from "./commun";
import { confirmer } from "@/components/ui/Confirmation";

type Regle = { id: string; clientId: string | null; motif: string; sens: string; compte: string; tauxTVA: number; libelle: string | null; priorite: number; utilisations: number; actif: boolean };
type Proposition = { motif: string; sens: string; compte: string; occurrences: number };
const vide = { motif: "", sens: "TOUS", compte: "", tauxTVA: 0, libelle: "", priorite: 0, commune: false };

/** Règles d'affectation des lignes de relevé : appliquées quand on crée les écritures des lignes non rapprochées. */
export default function ReglesBancaires({ clientId, signaler, surChangement }: { clientId: string; signaler: (m: Message) => void; surChangement: () => void }) {
  const [regles, setRegles] = useState<Regle[]>([]);
  const [props, setProps] = useState<Proposition[]>([]);
  const [f, setF] = useState(vide);
  const [ouvert, setOuvert] = useState(false);
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/regles-bancaires?clientId=${clientId}`, signaler); if (d) { setRegles(d.regles); setProps(d.propositions); } }, [clientId, signaler]);
  useEffect(() => { if (ouvert) void charger(); }, [ouvert, charger]);
  const poster = async (corps: object, ok: string) => { const d = await appelApi("/api/compta/regles-bancaires", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) }); if (d) { signaler({ ok: true, texte: ok }); void charger(); surChangement(); } return !!d; };
  return (
    <div className="rounded border border-slate-200 p-3 text-sm space-y-2">
      <button className="font-semibold" onClick={() => setOuvert(!ouvert)}>{ouvert ? "▾" : "▸"} Règles bancaires automatiques</button>
      {ouvert && <>
        <p className="text-xs text-slate-500">Une ligne de relevé dont le libellé contient le motif est passée sur le compte de la règle (TVA séparée si un taux est indiqué) lorsque vous créez les écritures des lignes non rapprochées. Les règles du dossier passent avant celles du cabinet.</p>
        <div className="flex flex-wrap gap-2 items-end">
          <label>Motif du libellé<br /><input className={champ} placeholder="senelec" value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} /></label>
          <label>Sens<br /><select className={champ} value={f.sens} onChange={(e) => setF({ ...f, sens: e.target.value })}><option value="TOUS">Tous</option><option value="OUT">Sorties</option><option value="IN">Entrées</option></select></label>
          <label>Compte<br /><input className={`${champ} w-24`} placeholder="605200" value={f.compte} onChange={(e) => setF({ ...f, compte: e.target.value.replace(/\D/g, "") })} /></label>
          <label>TVA incluse<br /><select className={champ} value={f.tauxTVA} onChange={(e) => setF({ ...f, tauxTVA: Number(e.target.value) })}>{[0, 10, 18].map((x) => <option key={x} value={x}>{x} %</option>)}</select></label>
          <label>Libellé de l&apos;écriture<br /><input className={champ} placeholder="facultatif" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} /></label>
          <label className="flex items-center gap-1 pb-1"><input type="checkbox" checked={f.commune} onChange={(e) => setF({ ...f, commune: e.target.checked })} />Pour tout le cabinet</label>
          <button disabled={f.motif.length < 3 || f.compte.length < 3} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={async () => { if (await poster({ action: "creer", ...f, libelle: f.libelle || undefined }, "Règle créée.")) setF(vide); }}>Ajouter</button>
        </div>
        {props.length > 0 && <div className="text-xs bg-emerald-50 rounded p-2">Règles suggérées d&apos;après vos rapprochements : {props.map((p) => <button key={p.motif + p.sens} className="ml-2 underline text-emerald-700" onClick={() => poster({ action: "creer", motif: p.motif, sens: p.sens, compte: p.compte }, `Règle « ${p.motif} » → ${p.compte} créée.`)}>« {p.motif} » → {p.compte} ({p.occurrences} fois)</button>)}</div>}
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th>Motif</th><th>Sens</th><th>Compte</th><th>TVA</th><th>Portée</th><th>Utilisée</th><th /></tr></thead>
          <tbody>{regles.map((r) => <tr key={r.id} className={`border-t border-slate-100 ${r.actif ? "" : "text-slate-400"}`}><td>{r.motif}</td><td>{({ IN: "entrées", OUT: "sorties", TOUS: "tous" } as Record<string, string>)[r.sens]}</td><td>{r.compte}</td><td>{r.tauxTVA ? `${r.tauxTVA} %` : "—"}</td><td>{r.clientId ? "dossier" : "cabinet"}</td><td>{r.utilisations}</td><td className="space-x-2"><button className="underline" onClick={() => poster({ action: "basculer", id: r.id }, r.actif ? "Règle suspendue." : "Règle réactivée.")}>{r.actif ? "suspendre" : "réactiver"}</button><button className="underline text-red-600" onClick={async () => { if ((await confirmer("Supprimer cette règle ?"))) void poster({ action: "supprimer", id: r.id }, "Règle supprimée."); }}>supprimer</button></td></tr>)}
            {!regles.length && <tr><td colSpan={7} className="text-slate-500 py-2">Aucune règle pour l&apos;instant.</td></tr>}</tbody></table>
      </>}
    </div>
  );
}
