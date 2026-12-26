"use client";

import { useCallback, useEffect, useState } from "react";
import type { Anomalie } from "@/lib/compta/revision";
import { appelApi, type Message } from "./commun";
import BalanceAgeeSeuil from "./BalanceAgeeSeuil";

const SIGNIF: Record<string, { lib: string; classe: string }> = { SIGNIFICATIF: { lib: "Au-dessus du seuil", classe: "bg-red-600 text-white" }, A_EXAMINER: { lib: "À examiner", classe: "bg-amber-200 text-amber-900" }, INSIGNIFIANT: { lib: "Insignifiant", classe: "bg-slate-200 text-slate-600" } };

const STYLE = { BLOQUANT: "border-red-300 bg-red-50", ALERTE: "border-amber-300 bg-amber-50", INFO: "border-slate-200 bg-slate-50" };
const LIB = { BLOQUANT: "Bloquant", ALERTE: "À revoir", INFO: "Information" };

export default function OngletRevision({ clientId, exercice, signaler, ouvrirCompte }: { clientId: string; exercice: number; signaler: (m: Message) => void; ouvrirCompte: (c: string) => void }) {
  const [d, setD] = useState<{ anomalies: (Anomalie & { significativite?: string })[]; ecritures: number; tauxTVA: number; seuilSignification?: number } | null>(null);
  const charger = useCallback(async () => { const r = await appelApi(`/api/compta/revision?clientId=${clientId}&exercice=${exercice}`, signaler); if (r) setD(r); }, [clientId, exercice, signaler]);
  useEffect(() => { void charger(); }, [charger]);
  if (!d) return <p className="text-sm text-slate-500">Analyse en cours…</p>;
  const n = (g: keyof typeof LIB) => d.anomalies.filter((a) => a.gravite === g).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 items-center text-sm">
        <span>{d.ecritures} écriture(s) validée(s) analysée(s)</span>
        <span className="rounded bg-red-100 px-2 py-0.5">{n("BLOQUANT")} bloquant(s)</span>
        <span className="rounded bg-amber-100 px-2 py-0.5">{n("ALERTE")} à revoir</span>
        <span className="rounded bg-slate-100 px-2 py-0.5">{n("INFO")} information(s)</span>
        <button className="underline" onClick={charger}>Relancer</button>
      </div>
      {!d.anomalies.length && <p className="text-sm text-emerald-700">Aucune anomalie détectée par les contrôles automatiques. La revue de l&apos;expert reste nécessaire.</p>}
      {d.anomalies.map((a) => (
        <div key={a.code} className={`rounded border p-3 text-sm ${STYLE[a.gravite]}`}>
          <div className="flex justify-between gap-2"><strong>{a.titre}</strong><span className="flex items-center gap-1.5 text-xs">{a.significativite && SIGNIF[a.significativite] && <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${SIGNIF[a.significativite].classe}`}>{SIGNIF[a.significativite].lib}</span>}{LIB[a.gravite]}</span></div>
          <p className="mt-1">{a.detail}</p>
          {a.action && <p className="mt-1 text-xs text-slate-700">À faire : {a.action}</p>}
          {a.comptes && a.comptes.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{a.comptes.slice(0, 10).map((c) => <button key={c} className="text-xs underline" onClick={() => ouvrirCompte(c)}>grand livre {c}</button>)}</div>}
        </div>
      ))}
      <p className="text-xs text-slate-500">Contrôles automatiques sur les écritures validées (taux de TVA de référence : {d.tauxTVA} %). Ils signalent, ils ne corrigent rien : chaque point se traite par une écriture ou une contrepassation.{d.seuilSignification ? ` Seuil de signification : ${d.seuilSignification.toLocaleString("fr-FR")}.` : " Fixez un seuil de signification ci-dessous pour classer les anomalies."}</p>
      <BalanceAgeeSeuil clientId={clientId} exercice={exercice} signaler={signaler} />
    </div>
  );
}
