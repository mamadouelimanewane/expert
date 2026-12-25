"use client";

import { useCallback, useEffect, useState } from "react";
import { LIBELLES_SITUATION } from "@/lib/compta/situation";
import { appelApi, champ, fmt, type Message } from "./commun";
import { exporterXlsx } from "@/lib/compta/export-xlsx";

type Situation = { exercice: number; periode: string; mois: number; resultat: Record<string, number>; resultatN1: Record<string, number> | null; budget: { chiffreAffaires: number; charges: number; resultat: number } | null; bilan: Record<string, number>; brouillons: number };
const ecart = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / Math.abs(b)) * 100)} %` : "—");

export default function OngletSituation({ clientId, exercice, signaler }: { clientId: string; exercice: number; signaler: (m: Message) => void }) {
  const [periode, setPeriode] = useState(() => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); });
  const [s, setS] = useState<Situation | null>(null);
  const [publiees, setPubliees] = useState<{ id: string; periode: string; createdAt: string; publieePar: string | null }[]>([]);
  const [commentaire, setCommentaire] = useState("");
  const charger = useCallback(async () => { const d = await appelApi(`/api/compta/situation?clientId=${clientId}&exercice=${exercice}&periode=${periode}`, signaler); if (d) { setS(d.situation); setPubliees(d.publiees); } else setS(null); }, [clientId, exercice, periode, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-2 items-end">
        <label>Situation à fin de<br /><input type="month" className={champ} value={periode} onChange={(e) => setPeriode(e.target.value)} /></label>
        <button className="px-3 py-1.5 rounded border" onClick={() => window.print()}>Imprimer</button>
        {s && <button className="px-3 py-1.5 rounded border" onClick={() => void exporterXlsx(`Situation ${s.periode}.xlsx`, [{ nom: "Compte de résultat", lignes: [["Poste", String(exercice), String(exercice - 1)], ...Object.entries(s.resultat).map(([k, v]) => [LIBELLES_SITUATION[k], v, s.resultatN1?.[k] ?? null])] }, { nom: "Bilan", lignes: [["Poste", "Montant"], ...Object.entries(s.bilan).map(([k, v]) => [LIBELLES_SITUATION[k], v])] }])}>Exporter en Excel</button>}
      </div>
      {s && <>
        {s.brouillons > 0 && <p className="text-amber-700 text-xs">{s.brouillons} écriture(s) en brouillon sur la période ne sont pas comprises.</p>}
        <div className="grid md:grid-cols-2 gap-6">
          <div><h3 className="font-semibold mb-1">Compte de résultat cumulé ({s.mois} mois)</h3>
            <table className="w-full text-xs"><thead><tr className="text-left text-slate-500"><th /><th className="text-right">{exercice}</th><th className="text-right">{exercice - 1}</th><th className="text-right">Évolution</th></tr></thead>
              <tbody>{Object.entries(s.resultat).map(([k, v]) => <tr key={k} className={`border-t border-slate-100 ${k === "resultat" ? "font-semibold" : ""}`}><td>{LIBELLES_SITUATION[k]}</td><td className="text-right">{fmt(v) || "—"}</td><td className="text-right">{s.resultatN1 ? fmt(s.resultatN1[k]) || "—" : "—"}</td><td className="text-right">{s.resultatN1 ? ecart(v, s.resultatN1[k]) : "—"}</td></tr>)}</tbody></table>
            {s.budget && <p className="text-xs mt-2">Budget cumulé : chiffre d&apos;affaires {fmt(s.budget.chiffreAffaires)} (réalisé {ecart(s.resultat.chiffreAffaires, s.budget.chiffreAffaires)}), résultat {fmt(s.budget.resultat)} (réalisé {fmt(s.resultat.resultat) || 0}).</p>}
          </div>
          <div><h3 className="font-semibold mb-1">Bilan synthétique à fin {s.periode}</h3>
            <table className="w-full text-xs"><tbody>{Object.entries(s.bilan).map(([k, v]) => <tr key={k} className={`border-t border-slate-100 ${k.startsWith("total") ? "font-semibold" : ""}`}><td>{LIBELLES_SITUATION[k]}</td><td className="text-right">{fmt(v) || "—"}</td></tr>)}</tbody></table>
          </div>
        </div>
        <div className="rounded border border-slate-200 p-3 space-y-2">
          <label className="block">Commentaire pour le client<br /><textarea className={`${champ} w-full`} rows={3} value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Points marquants du mois, actions conseillées…" /></label>
          <button className="px-3 py-1.5 rounded bg-emerald-600 text-white" onClick={async () => { const d = await appelApi("/api/compta/situation", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, periode, commentaire: commentaire || undefined }) }); if (d) { signaler({ ok: true, texte: "Situation publiée sur le portail du client." }); setCommentaire(""); void charger(); } }}>Publier sur le portail du client</button>
          {publiees.length > 0 && <p className="text-xs text-slate-500">Déjà publiées : {publiees.map((p) => `${p.periode} (le ${new Date(p.createdAt).toLocaleDateString("fr-FR")})`).join(", ")}</p>}
        </div>
      </>}
    </div>
  );
}
