"use client";

import { useCallback, useEffect, useState } from "react";
import { appelApi, champ, fmt, type Message } from "./commun";

export type Section = { id: string; axe: string; code: string; libelle: string; actif: boolean };
type Rapport = { sections: { sectionId: string; charges: number; produits: number; resultat: number }[]; nonVentile: { charges: number; produits: number } };
type Suivi = { id: string; compte: string; sectionId: string | null; annuel: number; budget: number; realise: number; ecart: number; taux: number | null };

export default function OngletAnalytique({ clientId, exercice, signaler, surChangement }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void }) {
  const [sections, setSections] = useState<Section[]>([]);
  const [axe, setAxe] = useState("");
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [nouvelle, setNouvelle] = useState({ axe: "ACTIVITE", code: "", libelle: "" });
  const [suivi, setSuivi] = useState<{ mois: string[]; jusqua: number; suivi: Suivi[] } | null>(null);
  const [moisSuivi, setMoisSuivi] = useState<number | null>(null);
  const [budget, setBudget] = useState({ compte: "", sectionId: "", annuel: 0 });

  const axes = [...new Set(sections.map((s) => s.axe))];
  const charger = useCallback(async () => {
    const a = axe || "";
    const d = await appelApi(`/api/compta/analytique?clientId=${clientId}${a ? `&exercice=${exercice}&axe=${a}` : ""}`, signaler);
    if (d) { setSections(d.sections); setRapport(d.rapport ?? null); if (!a && d.sections[0]) setAxe(d.sections[0].axe); }
    const b = await appelApi(`/api/compta/budgets?clientId=${clientId}&exercice=${exercice}${moisSuivi !== null ? `&mois=${moisSuivi}` : ""}`, signaler);
    if (b) setSuivi(b);
  }, [clientId, exercice, axe, moisSuivi, signaler]);
  useEffect(() => { void charger(); }, [charger]);

  const creer = async () => {
    const d = await appelApi("/api/compta/analytique", signaler, { method: "POST", body: JSON.stringify({ clientId, ...nouvelle }) });
    if (d) { setNouvelle({ ...nouvelle, code: "", libelle: "" }); void charger(); surChangement(); }
  };
  const ajouterBudget = async () => {
    const d = await appelApi("/api/compta/budgets", signaler, { method: "POST", body: JSON.stringify({ clientId, exercice, compte: budget.compte, sectionId: budget.sectionId || null, annuel: budget.annuel }) });
    if (d) { signaler({ ok: true, texte: "Budget enregistré (réparti sur 12 mois)." }); setBudget({ compte: "", sectionId: "", annuel: 0 }); void charger(); }
  };
  const nomSection = (id: string | null) => { const s = sections.find((x) => x.id === id); return s ? `${s.code} ${s.libelle}` : "—"; };

  return (
    <div className="space-y-4">
      <div className="rounded border border-slate-200 p-3 space-y-2">
        <h3 className="font-semibold text-sm">Sections analytiques</h3>
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <label>Axe<br /><input className={`${champ} w-32`} list="axes" value={nouvelle.axe} onChange={(e) => setNouvelle({ ...nouvelle, axe: e.target.value })} /><datalist id="axes">{["ACTIVITE", "PROJET", "SITE", "CHANTIER", ...axes].map((a) => <option key={a} value={a} />)}</datalist></label>
          <label>Code<br /><input className={`${champ} w-24`} value={nouvelle.code} onChange={(e) => setNouvelle({ ...nouvelle, code: e.target.value })} /></label>
          <label>Libellé<br /><input className={champ} value={nouvelle.libelle} onChange={(e) => setNouvelle({ ...nouvelle, libelle: e.target.value })} /></label>
          <button disabled={!nouvelle.code || !nouvelle.libelle} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={creer}>Ajouter</button>
        </div>
        <div className="flex flex-wrap gap-1 text-xs">{sections.map((s) => <span key={s.id} className={`rounded px-2 py-0.5 ${s.actif ? "bg-slate-100" : "bg-slate-50 text-slate-400 line-through"}`}>{s.axe} · {s.code} {s.libelle} <button className="underline" onClick={async () => { if (await appelApi("/api/compta/analytique", signaler, { method: "PATCH", body: JSON.stringify({ id: s.id, actif: !s.actif }) })) void charger(); }}>{s.actif ? "désactiver" : "réactiver"}</button></span>)}</div>
        <p className="text-xs text-slate-500">La ventilation se fait à la saisie, ligne par ligne, sur les comptes de charges et de produits (bouton « analytique » de la ligne).</p>
      </div>

      {axes.length > 0 && (
        <div className="rounded border border-slate-200 p-3 space-y-2">
          <div className="flex gap-2 items-center"><h3 className="font-semibold text-sm">Résultat par section {exercice}</h3><select className={champ} value={axe} onChange={(e) => setAxe(e.target.value)}>{axes.map((a) => <option key={a}>{a}</option>)}</select></div>
          {rapport && (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th>Section</th><th className="text-right">Produits</th><th className="text-right">Charges</th><th className="text-right">Résultat</th></tr></thead>
              <tbody>
                {rapport.sections.map((r) => <tr key={r.sectionId} className="border-t border-slate-100"><td>{nomSection(r.sectionId)}</td><td className="text-right">{fmt(r.produits)}</td><td className="text-right">{fmt(r.charges)}</td><td className={`text-right font-medium ${r.resultat < 0 ? "text-red-700" : ""}`}>{fmt(r.resultat) || 0}</td></tr>)}
                <tr className="border-t border-slate-100 text-slate-500"><td>Non ventilé</td><td className="text-right">{fmt(rapport.nonVentile.produits)}</td><td className="text-right">{fmt(rapport.nonVentile.charges)}</td><td className="text-right">{fmt(rapport.nonVentile.produits - rapport.nonVentile.charges) || 0}</td></tr>
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="rounded border border-slate-200 p-3 space-y-2">
        <div className="flex gap-2 items-center"><h3 className="font-semibold text-sm">Budget {exercice}</h3>{suivi && <label className="text-sm">cumul à fin <select className={champ} value={moisSuivi ?? suivi.jusqua} onChange={(e) => setMoisSuivi(Number(e.target.value))}>{suivi.mois.slice(0, 12).map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>}</div>
        <div className="flex flex-wrap gap-2 items-end text-sm">
          <label>Compte ou racine<br /><input className={`${champ} w-24`} placeholder="60, 622, 70" value={budget.compte} onChange={(e) => setBudget({ ...budget, compte: e.target.value.replace(/\D/g, "") })} /></label>
          <label>Section<br /><select className={champ} value={budget.sectionId} onChange={(e) => setBudget({ ...budget, sectionId: e.target.value })}><option value="">Toutes</option>{sections.filter((s) => s.actif).map((s) => <option key={s.id} value={s.id}>{s.axe} {s.code}</option>)}</select></label>
          <label>Montant annuel<br /><input type="number" min={0} className={`${champ} w-36`} value={budget.annuel || ""} onChange={(e) => setBudget({ ...budget, annuel: Number(e.target.value) })} /></label>
          <button disabled={!budget.compte || !budget.annuel} className="px-3 py-1.5 rounded bg-slate-800 text-white disabled:opacity-50" onClick={ajouterBudget}>Enregistrer</button>
        </div>
        {suivi && suivi.suivi.length > 0 && (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Compte</th><th>Section</th><th className="text-right">Annuel</th><th className="text-right">Budget cumulé</th><th className="text-right">Réalisé</th><th className="text-right">Écart</th><th className="text-right">%</th><th /></tr></thead>
            <tbody>
              {suivi.suivi.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td>{b.compte}</td><td>{nomSection(b.sectionId)}</td><td className="text-right">{fmt(b.annuel)}</td><td className="text-right">{fmt(b.budget)}</td><td className="text-right">{fmt(b.realise) || 0}</td>
                  <td className={`text-right ${(b.compte.startsWith("6") ? b.ecart > 0 : b.ecart < 0) ? "text-red-700" : "text-emerald-700"}`}>{fmt(b.ecart) || 0}</td><td className="text-right">{b.taux ?? "—"}</td>
                  <td><button className="text-xs underline text-red-600" onClick={async () => { if (await appelApi(`/api/compta/budgets?id=${b.id}`, signaler, { method: "DELETE" })) void charger(); }}>retirer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
