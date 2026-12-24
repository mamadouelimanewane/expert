"use client";

import { Fragment, useCallback, useEffect, useState } from "react";

type S = { duMois: { ca: number; charges: number; resultat: number }; cumul: { ca: number; resultat: number }; tresorerie: number; creancesClients: number; dettesFournisseurs: number; ecritures: number };
type Dossier = { clientId: string; nom: string; email: string | null; synthese: S; sujet: string; texte: string; envoyeeLe: string | null };
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
const moisDefaut = () => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };

export default function SyntheseMensuellePage() {
  const [mois, setMois] = useState(moisDefaut());
  const [data, setData] = useState<{ dossiers: Dossier[]; actif: boolean; email: boolean } | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const charger = useCallback(async () => {
    const r = await fetch(`/api/clients/synthese-mensuelle?mois=${mois}`); const d = await r.json().catch(() => ({}));
    if (r.ok) setData(d); else setMessage({ ok: false, texte: d.error ?? "Erreur." });
  }, [mois]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => {
    const r = await fetch("/api/clients/synthese-mensuelle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const d = await r.json().catch(() => ({}));
    setMessage(r.ok ? { ok: true, texte: ok } : { ok: false, texte: d.error ?? "Erreur." });
    if (r.ok) void charger();
  };

  return (
    <div className="p-6 space-y-4 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tableau de bord mensuel des clients</h1>
        <p className="text-sm text-slate-600">Pour chaque dossier tenu dans le journal comptable : activité du mois, cumul de l&apos;année, trésorerie, créances et dettes, envoyés au client par e-mail.</p>
      </div>
      <div className="flex flex-wrap gap-4 items-end text-sm">
        <label>Mois<br /><input type="month" className="border border-slate-300 rounded px-2 py-1" value={mois} onChange={(e) => setMois(e.target.value)} /></label>
        {data && <label className="flex items-center gap-2"><input type="checkbox" checked={data.actif} disabled={!data.email} onChange={(e) => poster({ action: "reglage", actif: e.target.checked }, e.target.checked ? "Envoi automatique activé : le 5 de chaque mois." : "Envoi automatique désactivé.")} /> Envoyer automatiquement le 5 de chaque mois{!data.email && " (e-mail non configuré)"}</label>}
      </div>
      {message && <div className={`text-sm rounded px-3 py-2 ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{message.texte}</div>}
      {data?.dossiers.length === 0 && <p className="text-sm text-slate-500">Aucun dossier n&apos;a d&apos;écritures validées sur cet exercice dans le journal comptable.</p>}
      {data && data.dossiers.length > 0 && (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-slate-500"><th>Client</th><th className="text-right">CA du mois</th><th className="text-right">Résultat du mois</th><th className="text-right">Résultat cumulé</th><th className="text-right">Trésorerie</th><th className="text-right">Créances</th><th>Envoi</th></tr></thead>
          <tbody>
            {data.dossiers.map((d) => (
              <Fragment key={d.clientId}>
                <tr className="border-t border-slate-100">
                  <td><button className="underline" onClick={() => setOuvert(ouvert === d.clientId ? null : d.clientId)}>{d.nom}</button>{!d.synthese.ecritures && <span className="ml-1 text-xs text-amber-700">(aucune écriture ce mois-ci)</span>}</td>
                  <td className="text-right">{f(d.synthese.duMois.ca)}</td><td className="text-right">{f(d.synthese.duMois.resultat)}</td><td className="text-right">{f(d.synthese.cumul.resultat)}</td><td className="text-right">{f(d.synthese.tresorerie)}</td><td className="text-right">{f(d.synthese.creancesClients)}</td>
                  <td>{d.envoyeeLe ? `envoyé le ${new Date(d.envoyeeLe).toLocaleDateString("fr-FR")}` : d.email && data.email ? <button className="underline text-emerald-700" onClick={() => poster({ action: "envoyer", clientId: d.clientId, mois }, `Tableau de bord envoyé à ${d.nom}.`)}>Envoyer</button> : <span className="text-xs text-slate-400">{d.email ? "e-mail non configuré" : "pas d'e-mail"}</span>}</td>
                </tr>
                {ouvert === d.clientId && <tr><td colSpan={7}><pre className="text-xs whitespace-pre-wrap bg-slate-50 rounded p-2">{d.texte}</pre></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
      <p className="text-xs text-slate-500">Montants en FCFA, d&apos;après les écritures validées. Chiffres provisoires tant que l&apos;exercice n&apos;est pas clôturé.</p>
    </div>
  );
}
