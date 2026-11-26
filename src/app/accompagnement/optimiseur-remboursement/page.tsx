"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock, Sparkles, TrendingDown } from "lucide-react";
import {
  optimiserPlanRemboursement,
  type InputOptimiseurRemboursement,
  type ResultatOptimiseurRemboursement,
  type TypeScenarioRemboursement,
} from "@/lib/ohada/optimiseur-remboursement";

const INITIAL_INPUT: InputOptimiseurRemboursement = {
  capitalXOF: 150_000_000,
  tauxAnnuelPourcent: 9.0,
  dureeMois: 48,
  differeMois: 6,
  ebeAnnuelXOF: 72_000_000,
};

export default function OptimiseurRemboursementPage() {
  const [form, setForm] = useState<InputOptimiseurRemboursement>(INITIAL_INPUT);
  const [resultat, setResultat] = useState<ResultatOptimiseurRemboursement>(() =>
    optimiserPlanRemboursement(INITIAL_INPUT)
  );
  const [scenarioActif, setScenarioActif] =
    useState<TypeScenarioRemboursement>("AMORTISSEMENT_CONSTANT");
  const [loading, setLoading] = useState(false);

  const simuler = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/optimiseur-remboursement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("API indisponible");
      const data = (await res.json()) as ResultatOptimiseurRemboursement;
      setResultat(data);
      setScenarioActif(data.scenarioRecommande);
    } catch {
      const local = optimiserPlanRemboursement(form);
      setResultat(local);
      setScenarioActif(local.scenarioRecommande);
    } finally {
      setLoading(false);
    }
  };

  const scenarioSelectionne =
    resultat.scenarios.find((s) => s.type === scenarioActif) ?? resultat.scenarios[0];

  const updateNumber = (key: keyof InputOptimiseurRemboursement, val: string) => {
    setForm((prev) => ({ ...prev, [key]: Number(val) || 0 }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/accompagnement"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour au Pôle Accompagnement
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              STRUCTURATION DE DETTE &amp; DSCR BCEAO
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Optimiseur de Plan de Remboursement
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Arbitrage entre annuités constantes, amortissement constant et différé partiel sous contrainte de DSCR (≥ 1,25x)
          </p>
        </div>
        <button
          type="button"
          onClick={simuler}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {loading ? "Optimisation..." : "Optimiser les scénarios"}
        </button>
      </div>

      {/* Formulaire */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Capital emprunté (XOF)</label>
          <input
            type="number"
            value={form.capitalXOF}
            onChange={(e) => updateNumber("capitalXOF", e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Taux annuel (%)</label>
          <input
            type="number"
            step={0.25}
            value={form.tauxAnnuelPourcent}
            onChange={(e) => updateNumber("tauxAnnuelPourcent", e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Durée totale (mois)</label>
          <input
            type="number"
            min={1}
            value={form.dureeMois}
            onChange={(e) => updateNumber("dureeMois", e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Différé partiel (mois)</label>
          <input
            type="number"
            min={0}
            value={form.differeMois}
            onChange={(e) => updateNumber("differeMois", e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">EBE annuel prévisionnel (XOF)</label>
          <input
            type="number"
            value={form.ebeAnnuelXOF}
            onChange={(e) => updateNumber("ebeAnnuelXOF", e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
      </div>

      {/* Recommandation */}
      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Structure recommandée : {resultat.scenarioRecommande.replace("_", " ")}
            </div>
            <p className="text-sm text-slate-200 mt-1">{resultat.commentaireStrategique}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-slate-400 flex items-center justify-end gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" /> Écart max d&apos;intérêts
          </div>
          <div className="text-xl font-bold font-mono text-emerald-400">
            {resultat.economieInteretsMaxXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
      </div>

      {/* Cartes des 3 scénarios */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {resultat.scenarios.map((sc) => {
          const isBest = sc.type === resultat.scenarioRecommande;
          const isSelected = sc.type === scenarioActif;
          return (
            <button
              key={sc.type}
              type="button"
              onClick={() => setScenarioActif(sc.type)}
              className={`text-left bg-slate-900 rounded-xl p-6 space-y-4 border transition-colors ${
                isSelected
                  ? "border-cyan-400 ring-1 ring-cyan-400/30"
                  : isBest
                    ? "border-emerald-500/60"
                    : "border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{sc.libelle}</h3>
                {isBest && (
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                    RECOMMANDÉ
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Total intérêts</div>
                  <div className="text-base font-bold font-mono text-white">
                    {sc.totalInteretsXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">DSCR min / moy</div>
                  <div
                    className={`text-base font-bold font-mono ${
                      sc.dscrMin >= 1.25
                        ? "text-emerald-400"
                        : sc.dscrMin >= 1.0
                          ? "text-amber-400"
                          : "text-rose-400"
                    }`}
                  >
                    {sc.dscrMin}x / {sc.dscrMoyen}x
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Mensualité min</div>
                  <div className="font-mono text-slate-200">
                    {sc.mensualiteMinXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Mensualité max</div>
                  <div className="font-mono text-slate-200">
                    {sc.mensualiteMaxXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
              </div>
              <div className="text-[11px] text-cyan-400 font-semibold">
                {isSelected ? "Échéancier affiché ci-dessous ↓" : "Cliquer pour afficher l'échéancier"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Tableau d'amortissement du scénario sélectionné (12 premières échéances + fin) */}
      {scenarioSelectionne && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-cyan-400" />
              Échéancier détaillé — {scenarioSelectionne.libelle} (12 premiers mois)
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              {scenarioSelectionne.echeances.length} mensualités au total
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Mois</th>
                  <th className="px-4 py-3 text-right">Capital début</th>
                  <th className="px-4 py-3 text-right">Intérêts</th>
                  <th className="px-4 py-3 text-right">Amortissement</th>
                  <th className="px-4 py-3 text-right">Mensualité</th>
                  <th className="px-4 py-3 text-right">Capital restant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {scenarioSelectionne.echeances.slice(0, 12).map((row) => (
                  <tr key={row.mois} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 text-slate-300">M{row.mois}</td>
                    <td className="px-4 py-2.5 text-right text-slate-300">
                      {row.capitalRestantDebutXOF.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-400">
                      {row.interetXOF.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-emerald-400">
                      {row.amortissementXOF.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-white">
                      {row.mensualiteXOF.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-400">
                      {row.capitalRestantFinXOF.toLocaleString("fr-FR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
