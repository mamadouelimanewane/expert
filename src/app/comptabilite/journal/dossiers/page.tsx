"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Dossier = { clientId: string; nom: string; validees: number; brouillons: number; derniereEcriture: string | null; derniereActivite: string | null; resultat: number; tresorerie: number; moisVerrouilles: number; cloture: boolean };
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");

export default function DossiersProductionPage() {
  const [exercice, setExercice] = useState(new Date().getFullYear());
  const [d, setD] = useState<{ moisEcoules: number; dossiers: Dossier[]; sansJournal: number; error?: string; avertissements?: string[] } | null>(null);
  useEffect(() => { fetch(`/api/compta/dossiers?exercice=${exercice}`).then((r) => r.json()).then(setD).catch(() => setD({ moisEcoules: 0, dossiers: [], sansJournal: 0, error: "Chargement impossible." })); }, [exercice]);
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Production comptable des dossiers</h1>
        <p className="text-sm text-slate-600">Avancement de la tenue de chaque dossier dans le journal comptable : écritures, brouillons à valider, mois verrouillés, résultat et trésorerie provisoires.</p>
      </div>
      <label className="text-sm">Exercice <input type="number" className="border border-slate-300 rounded px-2 py-1 w-24" value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
      {!d ? <p className="text-sm text-slate-500">Chargement…</p> : d.error ? <p className="text-sm text-red-700">{d.error}</p> : (
        <>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Dossier</th><th className="text-right">Écritures</th><th className="text-right">Brouillons</th><th>Dernière écriture</th><th>Mois verrouillés</th><th className="text-right">Résultat provisoire</th><th className="text-right">Trésorerie</th><th>État</th></tr></thead>
            <tbody>
              {d.dossiers.map((x) => (
                <tr key={x.clientId} className="border-t border-slate-100">
                  <td><Link className="underline" href={`/comptabilite/journal?clientId=${x.clientId}&exercice=${exercice}`}>{x.nom}</Link></td>
                  <td className="text-right">{x.validees}</td>
                  <td className={`text-right ${x.brouillons ? "text-amber-700 font-medium" : ""}`}>{x.brouillons}</td>
                  <td>{x.derniereEcriture ? new Date(x.derniereEcriture).toLocaleDateString("fr-FR") : "—"}</td>
                  <td>{x.moisVerrouilles} / {d.moisEcoules}</td>
                  <td className={`text-right ${x.resultat < 0 ? "text-red-700" : ""}`}>{f(x.resultat)}</td>
                  <td className={`text-right ${x.tresorerie < 0 ? "text-red-700" : ""}`}>{f(x.tresorerie)}</td>
                  <td>{x.cloture ? <span className="text-emerald-700">clôturé</span> : x.moisVerrouilles >= d.moisEcoules && d.moisEcoules > 0 ? "à jour" : "en cours"}</td>
                </tr>
              ))}
              {!d.dossiers.length && <tr><td colSpan={8} className="text-slate-500 py-4">Aucun dossier tenu dans le journal comptable sur cet exercice.</td></tr>}
            </tbody>
          </table>
          {(d.avertissements?.length ?? 0) > 0 && <p className="text-xs text-amber-700">Données partielles : {d.avertissements!.join(" · ")}</p>}
          {d.sansJournal > 0 && <p className="text-xs text-slate-500">{d.sansJournal} dossier(s) actif(s) sans écriture dans le journal comptable sur cet exercice.</p>}
        </>
      )}
    </div>
  );
}
