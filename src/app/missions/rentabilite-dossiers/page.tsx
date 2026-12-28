"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";

type D = { clientId: string; nom: string; honorairesPrevus: number; heures: number; coutTemps: number; factureHT: number; avancement: number; aFacturer: number; marge: number; tauxRealisation: number | null; resteAEncaisser: number; alertes: string[] };
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");

export default function RentabiliteDossiersPage() {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [d, setD] = useState<{ dossiers: D[]; total: { prevus: number; facture: number; cout: number; aFacturer: number }; error?: string } | null>(null);
  useEffect(() => { fetch(`/api/cabinet/rentabilite-dossiers?annee=${annee}`).then((r) => r.json()).then(setD).catch(() => setD(null)); }, [annee]);
  return (
    <div className="p-6 space-y-4">
      <EnTetePage titre="Rentabilité par dossier" description="Honoraires prévus aux lettres de mission signées, temps passé au coût horaire interne, honoraires facturés, avancement de la tenue (mois verrouillés et cycles de révision validés) et montant à facturer à l&apos;avancement." />
      <label className="text-sm">Année <input type="number" className="border border-slate-300 rounded px-2 py-1 w-24" value={annee} onChange={(e) => setAnnee(Number(e.target.value))} /></label>
      {!d ? <LoadingState /> : d.error ? <p className="text-sm text-red-700">{d.error}</p> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            {[["Honoraires prévus", d.total.prevus], ["Facturé HT", d.total.facture], ["Coût du temps", d.total.cout], ["À facturer à l'avancement", d.total.aFacturer]].map(([l, v]) => <div key={l as string} className="rounded border p-2"><div className="text-xs text-slate-500">{l}</div><div className="font-semibold">{f(v as number)}</div></div>)}
          </div>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Dossier</th><th className="text-right">Prévu</th><th className="text-right">Heures</th><th className="text-right">Coût</th><th className="text-right">Facturé HT</th><th className="text-right">Marge</th><th className="text-right">Avancement</th><th className="text-right">À facturer</th><th /></tr></thead>
            <tbody>
              {d.dossiers.map((x) => (
                <tr key={x.clientId} className="border-t border-slate-100 align-top">
                  <td>{x.nom}{x.alertes.length > 0 && <ul className="text-xs text-amber-700">{x.alertes.map((a) => <li key={a}>{a}</li>)}</ul>}</td>
                  <td className="text-right">{f(x.honorairesPrevus)}</td><td className="text-right">{x.heures}</td><td className="text-right">{f(x.coutTemps)}</td><td className="text-right">{f(x.factureHT)}</td>
                  <td className={`text-right ${x.marge < 0 ? "text-red-700" : "text-emerald-700"}`}>{f(x.marge)}</td><td className="text-right">{x.avancement} %</td><td className="text-right font-medium">{f(x.aFacturer)}</td>
                  <td>{x.aFacturer > 0 && <Link className="text-xs underline text-emerald-700" href={`/billing/new?clientId=${x.clientId}&montant=${x.aFacturer}&libelle=${encodeURIComponent(`Honoraires ${annee} — situation à ${x.avancement} % d'avancement`)}`}>préparer la facture</Link>}</td>
                </tr>
              ))}
              {!d.dossiers.length && <tr><td colSpan={9} className="text-slate-500 py-4">Aucun dossier avec lettre de mission, temps ou facture sur l&apos;année.</td></tr>}
            </tbody>
          </table>
          <p className="text-xs text-slate-500">Le coût du temps utilise le coût horaire interne de chaque collaborateur (fiche utilisateur). Avancement : 80 % la tenue mensuelle, 20 % le dossier de révision.</p>
        </>
      )}
    </div>
  );
}
