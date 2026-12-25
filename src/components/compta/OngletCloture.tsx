"use client";

import { useCallback, useEffect, useState } from "react";
import type { Etape } from "@/lib/compta/cloture";
import { appelApi, champ, fmt, type Message } from "./commun";

type IS = { resultatComptable: number; baseImposable: number; simulation: { isDu: number; minimumApplique: boolean; tauxIS: number; is: number; impotMinimum: number; avertissements: string[] } | null; avertissement: string | null } | null;
type Aff = { ouverture: string; resultat: number; capital: number; reserveLegale: number; reportDebiteur: number; faite: boolean; proposition: { detail: Record<string, number>; erreur: string | null } };
const ICONE: Record<string, string> = { OK: "✓", A_FAIRE: "●", ALERTE: "!", SANS_OBJET: "—" };
const COULEUR: Record<string, string> = { OK: "text-emerald-700", A_FAIRE: "text-red-700", ALERTE: "text-amber-700", SANS_OBJET: "text-slate-400" };

export default function OngletCloture({ clientId, exercice, signaler, surChangement, allerA }: { clientId: string; exercice: number; signaler: (m: Message) => void; surChangement: () => void; allerA: (onglet: string) => void }) {
  const [d, setD] = useState<{ etapes: Etape[]; is: IS; pertesLatentes: number; provisionFaite: boolean; impotFait: boolean; affectationPrecedente: Aff | null } | null>(null);
  const [impot, setImpot] = useState<{ montant: number; minimum: boolean } | null>(null);
  const [aff, setAff] = useState({ date: `${exercice}-06-30`, dividendes: 0, autresReserves: 0 });

  const charger = useCallback(async () => {
    const r = await appelApi(`/api/compta/fin-exercice?clientId=${clientId}&exercice=${exercice}`, signaler);
    if (r) { setD(r); if (r.is?.simulation) setImpot((x) => x ?? { montant: r.is.simulation.isDu, minimum: r.is.simulation.minimumApplique }); }
  }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  const poster = async (corps: object, ok: string) => {
    const r = await appelApi("/api/compta/fin-exercice", signaler, { method: "POST", body: JSON.stringify({ clientId, ...corps }) });
    if (r) { signaler({ ok: true, texte: ok }); void charger(); surChangement(); }
  };

  if (!d) return <p className="text-sm text-slate-500">Analyse de l&apos;exercice…</p>;
  const faites = d.etapes.filter((e) => e.etat === "OK" || e.etat === "SANS_OBJET").length;
  return (
    <div className="space-y-4">
      <div className="rounded border border-slate-200 p-3">
        <h3 className="font-semibold text-sm mb-2">Clôture de l&apos;exercice {exercice} — {faites}/{d.etapes.length} étapes</h3>
        <ol className="space-y-1 text-sm">
          {d.etapes.map((e) => (
            <li key={e.code} className="flex gap-2 items-start">
              <span className={`w-4 font-bold ${COULEUR[e.etat]}`}>{ICONE[e.etat]}</span>
              <span className="flex-1"><strong>{e.titre}</strong> — {e.detail}</span>
              {e.onglet && e.etat !== "OK" && e.etat !== "SANS_OBJET" && e.onglet !== "Clôture" && <button className="text-xs underline" onClick={() => allerA(e.onglet!)}>ouvrir</button>}
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
        <h3 className="font-semibold">Impôt sur le résultat {exercice}</h3>
        {d.is && <p>Résultat comptable avant impôt : <strong>{fmt(d.is.resultatComptable) || 0}</strong>{d.is.simulation ? <> · impôt calculé : <strong>{fmt(d.is.simulation.isDu) || 0}</strong> (IS {d.is.simulation.tauxIS} % : {fmt(d.is.simulation.is) || 0} ; minimum : {fmt(d.is.simulation.impotMinimum) || 0}{d.is.simulation.minimumApplique ? ", retenu" : ""})</> : <> · {d.is.avertissement}</>}</p>}
        <p className="text-xs text-slate-500">Sans réintégration ni déduction : pour le calcul détaillé, utilisez l&apos;onglet Déclarations & états, puis reportez le montant ici.</p>
        {d.impotFait ? <p className="text-emerald-700">Impôt comptabilisé.</p> : impot && (
          <div className="flex flex-wrap gap-2 items-end">
            <label>Montant de l&apos;impôt<br /><input type="number" min={0} className={`${champ} w-36`} value={impot.montant || ""} onChange={(e) => setImpot({ ...impot, montant: Number(e.target.value) })} /></label>
            <label className="flex items-center gap-1 pb-1"><input type="checkbox" checked={impot.minimum} onChange={(e) => setImpot({ ...impot, minimum: e.target.checked })} />impôt minimum forfaitaire</label>
            <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "impot", exercice, montant: impot.montant, minimumApplique: impot.minimum }, "Écriture d'impôt créée en brouillon.")}>Comptabiliser l&apos;impôt</button>
          </div>
        )}
      </div>

      {d.pertesLatentes > 0 && (
        <div className="rounded border border-slate-200 p-3 text-sm space-y-1">
          <h3 className="font-semibold">Provision pour perte de change</h3>
          <p>Pertes latentes constatées (478) : <strong>{fmt(d.pertesLatentes)}</strong>.</p>
          {d.provisionFaite ? <p className="text-emerald-700">Provision passée (reprise à l&apos;ouverture par l&apos;extourne).</p> : <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "provisionChange", exercice }, "Provision pour perte de change créée en brouillon.")}>Provisionner</button>}
        </div>
      )}

      <div className="rounded border border-slate-200 p-3 space-y-2 text-sm">
        <h3 className="font-semibold">Affectation du résultat de l&apos;exercice {exercice - 1}</h3>
        {!d.affectationPrecedente ? <p className="text-slate-500">L&apos;exercice {exercice - 1} n&apos;est pas clôturé dans le journal : l&apos;affectation se fait après la clôture, à partir des à-nouveaux.</p> : d.affectationPrecedente.faite ? <p className="text-emerald-700">Affectation comptabilisée.</p> : (
          <>
            <p>Résultat à affecter : <strong>{fmt(d.affectationPrecedente.resultat) || 0}</strong> · capital : {fmt(d.affectationPrecedente.capital) || 0} · réserve légale actuelle : {fmt(d.affectationPrecedente.reserveLegale) || 0}{d.affectationPrecedente.reportDebiteur > 0 && ` · pertes antérieures : ${fmt(d.affectationPrecedente.reportDebiteur)}`}</p>
            {d.affectationPrecedente.resultat > 0 && <p className="text-xs text-slate-600">Proposition : réserve légale {fmt(d.affectationPrecedente.proposition.detail.legale ?? 0) || 0} (1/10 du bénéfice diminué des pertes antérieures, jusqu&apos;à 1/5 du capital), le reste en report à nouveau sauf dividendes ou réserves décidés.</p>}
            <div className="flex flex-wrap gap-2 items-end">
              <label>Date de la décision<br /><input type="date" className={champ} value={aff.date} onChange={(e) => setAff({ ...aff, date: e.target.value })} /></label>
              {d.affectationPrecedente.resultat > 0 && <>
                <label>Dividendes<br /><input type="number" min={0} className={`${champ} w-32`} value={aff.dividendes || ""} onChange={(e) => setAff({ ...aff, dividendes: Number(e.target.value) })} /></label>
                <label>Autres réserves<br /><input type="number" min={0} className={`${champ} w-32`} value={aff.autresReserves || ""} onChange={(e) => setAff({ ...aff, autresReserves: Number(e.target.value) })} /></label>
              </>}
              <button className="px-3 py-1.5 rounded bg-slate-800 text-white" onClick={() => poster({ action: "affectation", exercice: exercice - 1, ...aff }, "Écriture d'affectation créée en brouillon.")}>Comptabiliser l&apos;affectation</button>
            </div>
            <p className="text-xs text-slate-500">À passer selon le procès-verbal de l&apos;assemblée ; vérifiez les statuts (réserves statutaires) avant validation.</p>
          </>
        )}
      </div>
    </div>
  );
}
