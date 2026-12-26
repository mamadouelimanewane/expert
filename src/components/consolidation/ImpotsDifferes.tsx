"use client";

import { useCallback, useEffect, useState } from "react";

type Entite = { id: string; name: string; country: string | null; tauxIS: number | null; tauxRetenu: number; tauxSaisi: boolean };
type Ligne = { source: string; libelle: string; base: number; taux: number; ida: number; idp: number; nature: "TEMPORAIRE" | "PERMANENTE" | "SANS_INCIDENCE" };
type Donnees = { groupe: { id: string; nom: string; tauxISDefaut: number } | null; entites: Entite[]; manuelles: { id: string; libelle: string; entityId: string | null; base: number; sens: "ACTIF" | "PASSIF" }[]; calcul: { lignes: Ligne[]; ida: number; idp: number; net: number } };

const f = (n: number) => (n ? Math.round(n).toLocaleString("fr-FR") : "0");
const NATURE: Record<string, string> = { TEMPORAIRE: "Temporaire", PERMANENTE: "Permanente (pas d'impôt différé)", SANS_INCIDENCE: "Sans incidence sur le résultat" };
const champ = "bg-slate-800 border border-white/10 rounded-lg px-2 py-1 text-xs text-white";

/** Impôts différés du groupe : éliminations et retraitements à différence temporaire, au taux de chaque entité. */
export default function ImpotsDifferes() {
  const [d, setD] = useState<Donnees | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [taux, setTaux] = useState<Record<string, string>>({});
  const [defaut, setDefaut] = useState("30");
  const [n, setN] = useState({ libelle: "", entityId: "", base: "", sens: "ACTIF" as "ACTIF" | "PASSIF" });
  const charger = useCallback(async () => {
    const r = await fetch("/api/corporate/consolidation/impots-differes");
    const x = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(x.error ?? "Erreur."); return; }
    setD(x);
    if (x.groupe) { setDefaut(String(x.groupe.tauxISDefaut)); setTaux(Object.fromEntries((x.entites as Entite[]).map((e) => [e.id, e.tauxIS == null ? "" : String(e.tauxIS)]))); }
  }, []);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => {
    const r = await fetch("/api/corporate/consolidation/impots-differes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const x = await r.json().catch(() => ({}));
    setMsg(r.ok ? ok : x.error ?? "Erreur.");
    if (r.ok) void charger();
    return r.ok;
  };
  if (!d?.groupe) return null;
  const c = d.calcul;
  return (
    <section className="mt-8 rounded-[24px] border border-white/10 bg-slate-900 p-6 text-sm text-slate-200 space-y-4">
      <div>
        <h3 className="text-lg font-black text-white">Impôts différés</h3>
        <p className="text-xs text-slate-400">Une élimination qui modifie le résultat consolidé et un compte de bilan appelé à se retourner (marge interne en stock, plus-value interne sur immobilisation) crée une différence temporaire : impôt différé actif si le résultat diminue, passif s&apos;il augmente. Les dividendes internes (contrepartie en capitaux propres) sont des différences permanentes.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[["Impôts différés actifs", c.ida], ["Impôts différés passifs", c.idp], ["Effet net sur le résultat consolidé", c.net]].map(([l, v]) => <div key={l as string} className="rounded-xl bg-slate-800 p-3"><p className="text-[11px] text-slate-400">{l}</p><p className="text-lg font-black tabular-nums text-white">{f(v as number)}</p></div>)}
      </div>
      {c.lignes.length > 0 ? (
        <table className="w-full text-xs"><thead><tr className="text-left text-slate-400"><th>Origine</th><th>Libellé</th><th>Nature</th><th className="text-right">Incidence résultat</th><th className="text-right">Taux</th><th className="text-right">IDA</th><th className="text-right">IDP</th></tr></thead>
          <tbody>{c.lignes.map((l, i) => <tr key={i} className="border-t border-white/5"><td className="py-1">{l.source}</td><td>{l.libelle}</td><td>{NATURE[l.nature]}</td><td className="text-right">{f(l.base)}</td><td className="text-right">{l.taux} %</td><td className="text-right">{f(l.ida)}</td><td className="text-right">{f(l.idp)}</td></tr>)}</tbody></table>
      ) : <p className="text-xs text-slate-400">Aucune élimination ni retraitement pour l&apos;instant.</p>}

      <div className="space-y-2">
        <p className="text-xs font-bold text-white">Taux d&apos;impôt sur les bénéfices</p>
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <label>Défaut du groupe (%)<br /><input type="number" min={0} max={60} className={`${champ} w-20`} value={defaut} onChange={(e) => setDefaut(e.target.value)} /></label>
          {d.entites.map((e) => <label key={e.id}>{e.name}{e.country ? ` (${e.country})` : ""}<br /><input type="number" min={0} max={60} placeholder={`${e.tauxRetenu} proposé`} className={`${champ} w-28`} value={taux[e.id] ?? ""} onChange={(x) => setTaux({ ...taux, [e.id]: x.target.value })} /></label>)}
          <button type="button" className="rounded-lg bg-primary px-3 py-1.5 font-bold text-white" onClick={() => poster({ action: "taux", tauxISDefaut: Number(defaut) || 0, entites: d.entites.map((e) => ({ id: e.id, tauxIS: taux[e.id] === "" || taux[e.id] == null ? null : Number(taux[e.id]) })) }, "Taux enregistrés.")}>Enregistrer les taux</button>
        </div>
        <p className="text-[11px] text-slate-500">Taux proposés : 30 % au Sénégal, 25 % en Côte d&apos;Ivoire, sinon le taux du groupe. À vérifier selon la législation en vigueur et le régime de chaque entité.</p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold text-white">Retraitements à différence temporaire</p>
        {d.manuelles.map((m) => <div key={m.id} className="flex items-center justify-between text-xs"><span>{m.libelle} — {f(m.base)} ({m.sens === "ACTIF" ? "impôt différé actif" : "impôt différé passif"})</span><button type="button" className="text-red-400 underline" onClick={() => poster({ action: "retirer", id: m.id }, "Retraitement retiré.")}>Retirer</button></div>)}
        <div className="flex flex-wrap items-end gap-2 text-xs">
          <input className={`${champ} w-72`} placeholder="Ex. retraitement du crédit-bail, provision réglementée" value={n.libelle} onChange={(e) => setN({ ...n, libelle: e.target.value })} />
          <select className={champ} value={n.entityId} onChange={(e) => setN({ ...n, entityId: e.target.value })}><option value="">Groupe (taux par défaut)</option>{d.entites.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          <input type="number" min={0} className={`${champ} w-32`} placeholder="Base" value={n.base} onChange={(e) => setN({ ...n, base: e.target.value })} />
          <select className={champ} value={n.sens} onChange={(e) => setN({ ...n, sens: e.target.value as "ACTIF" | "PASSIF" })}><option value="ACTIF">Impôt différé actif</option><option value="PASSIF">Impôt différé passif</option></select>
          <button type="button" className="rounded-lg bg-primary px-3 py-1.5 font-bold text-white disabled:opacity-50" disabled={n.libelle.length < 3 || !(Number(n.base) > 0)} onClick={async () => { if (await poster({ action: "ajouter", libelle: n.libelle, entityId: n.entityId || null, base: Number(n.base), sens: n.sens }, "Retraitement ajouté.")) setN({ libelle: "", entityId: "", base: "", sens: "ACTIF" }); }}>Ajouter</button>
        </div>
      </div>
      {msg && <p className="text-xs text-emerald-300">{msg}</p>}
      <p className="text-[11px] text-slate-500">L&apos;écriture d&apos;impôt différé se passe comme une élimination, avec les comptes d&apos;impôts différés du plan de consolidation du groupe.</p>
    </section>
  );
}
