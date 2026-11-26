"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Landmark, Scale, Sparkles } from "lucide-react";
import {
  comparerModesFinancement,
  type InputComparateurFinancement,
  type ResultatComparateurFinancement,
} from "@/lib/ohada/comparateur-financement";

const INITIAL_INPUT: InputComparateurFinancement = {
  montantBesoinXOF: 120_000_000,
  dureeMois: 36,
  tauxISPourcent: 30,
  tauxCreditAnnuelPourcent: 8.5,
  fraisDossierCreditPourcent: 1.0,
  apportPersonnelPourcent: 20,
  tauxLeasingAnnuelPourcent: 10.5,
  valeurResiduellePourcent: 5,
  depotGarantieLeasingPourcent: 5,
  dsoMoyenJours: 60,
  commissionAffacturagePourcent: 1.2,
  tauxFinancementFactorAnnuelPourcent: 9.5,
  retenueGarantieFactorPourcent: 10,
};

export default function ComparateurFinancementPage() {
  const [form, setForm] = useState<InputComparateurFinancement>(INITIAL_INPUT);
  const [resultat, setResultat] = useState<ResultatComparateurFinancement>(() =>
    comparerModesFinancement(INITIAL_INPUT)
  );
  const [loading, setLoading] = useState(false);

  const lancerComparaison = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/comparateur-financement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("API indisponible");
      setResultat((await res.json()) as ResultatComparateurFinancement);
    } catch {
      setResultat(comparerModesFinancement(form));
    } finally {
      setLoading(false);
    }
  };

  const updateNumber = (key: keyof InputComparateurFinancement, val: string) => {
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
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              ARBITRAGE FINANCIER &amp; FISCAL OHADA
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Comparateur Multi-Financements : Crédit vs Leasing vs Affacturage
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Simulation du coût net après bouclier fiscal d&apos;IS, effort de trésorerie initial et délai de déblocage
          </p>
        </div>
        <button
          type="button"
          onClick={lancerComparaison}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {loading ? "Calcul en cours..." : "Comparer les 3 options"}
        </button>
      </div>

      {/* Paramètres */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Besoin &amp; Fiscalité
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Besoin de financement (XOF)</label>
            <input
              type="number"
              value={form.montantBesoinXOF}
              onChange={(e) => updateNumber("montantBesoinXOF", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Horizon (mois)</label>
            <input
              type="number"
              value={form.dureeMois}
              onChange={(e) => updateNumber("dureeMois", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Taux d&apos;IS (%)</label>
            <input
              type="number"
              value={form.tauxISPourcent}
              onChange={(e) => updateNumber("tauxISPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Crédit Bancaire
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Taux annuel (%)</label>
            <input
              type="number"
              step={0.1}
              value={form.tauxCreditAnnuelPourcent}
              onChange={(e) => updateNumber("tauxCreditAnnuelPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Apport personnel (%)</label>
            <input
              type="number"
              value={form.apportPersonnelPourcent}
              onChange={(e) => updateNumber("apportPersonnelPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Frais de dossier (%)</label>
            <input
              type="number"
              step={0.1}
              value={form.fraisDossierCreditPourcent}
              onChange={(e) => updateNumber("fraisDossierCreditPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
            Crédit-Bail (Leasing)
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Taux implicite annuel (%)</label>
            <input
              type="number"
              step={0.1}
              value={form.tauxLeasingAnnuelPourcent}
              onChange={(e) => updateNumber("tauxLeasingAnnuelPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Valeur résiduelle (%)</label>
            <input
              type="number"
              value={form.valeurResiduellePourcent}
              onChange={(e) => updateNumber("valeurResiduellePourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Dépôt de garantie (%)</label>
            <input
              type="number"
              value={form.depotGarantieLeasingPourcent}
              onChange={(e) => updateNumber("depotGarantieLeasingPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Affacturage (Factoring)
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">DSO moyen clients (jours)</label>
            <input
              type="number"
              value={form.dsoMoyenJours}
              onChange={(e) => updateNumber("dsoMoyenJours", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Commission affacturage (%)</label>
            <input
              type="number"
              step={0.1}
              value={form.commissionAffacturagePourcent}
              onChange={(e) => updateNumber("commissionAffacturagePourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Taux financement annuel (%)</label>
            <input
              type="number"
              step={0.1}
              value={form.tauxFinancementFactorAnnuelPourcent}
              onChange={(e) => updateNumber("tauxFinancementFactorAnnuelPourcent", e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
            />
          </div>
        </div>
      </div>

      {/* Bannière Recommandation */}
      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Option recommandée : {resultat.modeRecommande.replace("_", " ")}
            </div>
            <p className="text-sm text-slate-200 mt-1">{resultat.justificationRecommandation}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-slate-400">Économie maximale</div>
          <div className="text-xl font-bold font-mono text-emerald-400">
            {resultat.economieVsPlusCherXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
      </div>

      {/* Cartes comparatives */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {resultat.options.map((opt) => {
          const isBest = opt.mode === resultat.modeRecommande;
          return (
            <div
              key={opt.mode}
              className={`bg-slate-900 rounded-xl p-6 space-y-4 border ${
                isBest ? "border-emerald-500/70" : "border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {opt.mode === "CREDIT_BANCAIRE" ? (
                    <Landmark className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Scale className="w-5 h-5 text-cyan-400" />
                  )}
                  <h3 className="text-base font-bold text-white">{opt.libelle}</h3>
                </div>
                {isBest && (
                  <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    OPTIMAL
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-950/60 p-4 rounded-lg border border-slate-800">
                <div>
                  <div className="text-slate-400">Coût net après IS</div>
                  <div className="text-base font-bold font-mono text-white mt-0.5">
                    {opt.coutNetApresISXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Bouclier fiscal IS</div>
                  <div className="text-base font-bold font-mono text-emerald-400 mt-0.5">
                    -{opt.economieFiscaleISXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Charge mensuelle moy.</div>
                  <div className="font-mono font-semibold text-slate-200 mt-0.5">
                    {opt.mensualiteOuLoyerMoyenXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Taux effectif net</div>
                  <div className="font-mono font-semibold text-amber-400 mt-0.5">
                    {opt.tauxEffectifNetPourcent} % / an
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Apport / Retenue</div>
                  <div className="font-mono text-slate-300 mt-0.5">
                    {opt.apportOuRetenueInitialeXOF.toLocaleString("fr-FR")} XOF
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Délai déblocage</div>
                  <div className="font-mono text-slate-300 mt-0.5">{opt.delaiDeblocageJours} jours</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-emerald-400">Points forts</div>
                <ul className="space-y-1">
                  {opt.avantages.map((a, i) => (
                    <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-amber-400">Points de vigilance</div>
                <ul className="space-y-1">
                  {opt.limites.map((l, i) => (
                    <li key={i} className="text-xs text-slate-400">
                      • {l}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
