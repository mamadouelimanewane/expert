"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";

type D = { clientId: string; nom: string; honorairesPrevus: number; heures: number; coutTemps: number; factureHT: number; avancement: number; aFacturer: number; marge: number; tauxRealisation: number | null; resteAEncaisser: number; alertes: string[] };
type C = { id: string; nom: string; heures: number; cout: number; production: number; marge: number; dossiers: number; coutHoraireManquant: boolean };
type R = { dossiers: D[]; collaborateurs?: C[]; total: { prevus: number; facture: number; cout: number; aFacturer: number; encaisseTTC?: number; resteAEncaisserTTC?: number }; error?: string };
const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
type Tri = "aFacturer" | "marge" | "resteAEncaisser" | "heures";

// Tableau de rentabilité unique du cabinet : par dossier (prévu, temps, facturé, encaissé, marge, à facturer)
// et par collaborateur (heures, coût, production valorisée au prorata des heures sur chaque dossier facturé).
export default function RentabiliteDossiersPage() {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [vue, setVue] = useState<"dossiers" | "collaborateurs">("dossiers");
  const [tri, setTri] = useState<Tri>("aFacturer");
  const [d, setD] = useState<R | null>(null);
  useEffect(() => { fetch(`/api/cabinet/rentabilite-dossiers?annee=${annee}`).then((r) => r.json()).then(setD).catch(() => setD(null)); }, [annee]);
  const dossiers = useMemo(() => [...(d?.dossiers ?? [])].sort((a, b) => (tri === "marge" ? a.marge - b.marge : b[tri] - a[tri])), [d, tri]);
  const tuiles: [string, number | undefined][] = d ? [["Honoraires prévus", d.total.prevus], ["Facturé HT", d.total.facture], ["Encaissé TTC", d.total.encaisseTTC], ["Reste à encaisser TTC", d.total.resteAEncaisserTTC], ["Coût du temps", d.total.cout], ["Marge sur facturé", d.total.facture - d.total.cout], ["À facturer à l'avancement", d.total.aFacturer]] : [];
  return (
    <div className="p-6 space-y-4">
      <EnTetePage titre="Rentabilité du cabinet" description="Par dossier : honoraires prévus aux lettres de mission signées, temps au coût horaire interne, facturé, encaissé, avancement et montant à facturer. Par collaborateur : heures, coût et production valorisée." />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label>Année <input type="number" className="border border-slate-300 rounded px-2 py-1 w-24" value={annee} onChange={(e) => setAnnee(Number(e.target.value))} /></label>
        <div className="flex rounded border border-slate-300">
          {(["dossiers", "collaborateurs"] as const).map((v) => <button key={v} type="button" onClick={() => setVue(v)} className={`px-3 py-1 ${vue === v ? "bg-slate-800 text-white" : ""}`}>{v === "dossiers" ? "Par dossier" : "Par collaborateur"}</button>)}
        </div>
        {vue === "dossiers" && <label>Trier par <select className="border border-slate-300 rounded px-2 py-1" value={tri} onChange={(e) => setTri(e.target.value as Tri)}><option value="aFacturer">À facturer</option><option value="marge">Marge (pires d&apos;abord)</option><option value="resteAEncaisser">Reste à encaisser</option><option value="heures">Heures</option></select></label>}
      </div>
      {!d ? <LoadingState /> : d.error ? <p className="text-sm text-red-700">{d.error}</p> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2 text-sm">
            {tuiles.filter(([, v]) => v !== undefined).map(([l, v]) => <div key={l} className="rounded border p-2"><div className="text-xs text-slate-500">{l}</div><div className={`font-semibold ${l.startsWith("Marge") && (v ?? 0) < 0 ? "text-red-700" : ""}`}>{f(v ?? 0)}</div></div>)}
          </div>
          {vue === "dossiers" ? (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th>Dossier</th><th className="text-right">Prévu</th><th className="text-right">Heures</th><th className="text-right">Coût</th><th className="text-right">Facturé HT</th><th className="text-right">Marge</th><th className="text-right">Reste à encaisser</th><th className="text-right">Avancement</th><th className="text-right">À facturer</th><th /></tr></thead>
              <tbody>
                {dossiers.map((x) => (
                  <tr key={x.clientId} className="border-t border-slate-100 align-top">
                    <td>{x.nom}{x.alertes.length > 0 && <ul className="text-xs text-amber-700">{x.alertes.map((a) => <li key={a}>{a}</li>)}</ul>}</td>
                    <td className="text-right">{f(x.honorairesPrevus)}</td><td className="text-right">{x.heures}</td><td className="text-right">{f(x.coutTemps)}</td><td className="text-right">{f(x.factureHT)}</td>
                    <td className={`text-right ${x.marge < 0 ? "text-red-700" : "text-emerald-700"}`}>{f(x.marge)}</td><td className="text-right">{f(x.resteAEncaisser ?? 0)}</td><td className="text-right">{x.avancement} %</td><td className="text-right font-medium">{f(x.aFacturer)}</td>
                    <td>{x.aFacturer > 0 && <Link className="text-xs underline text-emerald-700" href={`/billing/new?clientId=${x.clientId}&montant=${x.aFacturer}&libelle=${encodeURIComponent(`Honoraires ${annee} — situation à ${x.avancement} % d'avancement`)}`}>préparer la facture</Link>}</td>
                  </tr>
                ))}
                {!dossiers.length && <tr><td colSpan={10} className="text-slate-500 py-4">Aucun dossier avec lettre de mission, temps ou facture sur l&apos;année.</td></tr>}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th>Collaborateur</th><th className="text-right">Dossiers</th><th className="text-right">Heures</th><th className="text-right">Coût</th><th className="text-right">Production valorisée</th><th className="text-right">Marge</th><th className="text-right">Production par heure</th></tr></thead>
              <tbody>
                {(d.collaborateurs ?? []).map((c) => (
                  <tr key={c.id} className="border-t border-slate-100">
                    <td>{c.nom}{c.coutHoraireManquant && <span className="ml-1 text-xs text-amber-700">(coût horaire non renseigné)</span>}</td>
                    <td className="text-right">{c.dossiers}</td><td className="text-right">{c.heures}</td><td className="text-right">{f(c.cout)}</td><td className="text-right">{f(c.production)}</td>
                    <td className={`text-right ${c.marge < 0 ? "text-red-700" : "text-emerald-700"}`}>{f(c.marge)}</td><td className="text-right">{c.heures ? f(c.production / c.heures) : "—"}</td>
                  </tr>
                ))}
                {!(d.collaborateurs ?? []).length && <tr><td colSpan={7} className="text-slate-500 py-4">Aucun temps saisi sur l&apos;année.</td></tr>}
              </tbody>
            </table>
          )}
          <p className="text-xs text-slate-500">Coût du temps : coût horaire interne de chaque collaborateur (fiche utilisateur). Production valorisée : facturé HT de chaque dossier réparti au prorata des heures passées dessus. Avancement : 80 % la tenue mensuelle, 20 % le dossier de révision.</p>
        </>
      )}
    </div>
  );
}
