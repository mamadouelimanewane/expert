"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BrainCircuit, FileSpreadsheet, ShieldAlert } from "lucide-react";
import {
  réaliserRevisionComptable,
  type LigneBalance,
  type RésultatRevisionComptable,
  type ÉcritureJournal,
} from "@/lib/ohada/revision-comptable-ia";

const DEMO_BALANCE: LigneBalance[] = [
  { compte: "101000", libellé: "Capital social", soldeDebiteurXOF: 0, soldeCréditeurXOF: 50_000_000 },
  { compte: "401100", libellé: "Fournisseur SONATEL (solde débiteur anomal)", soldeDebiteurXOF: 450_000, soldeCréditeurXOF: 0 },
  { compte: "411200", libellé: "Client DAKAR LOGISTIQUE (solde créditeur)", soldeDebiteurXOF: 0, soldeCréditeurXOF: 1_250_000 },
  { compte: "471000", libellé: "Compte d'attente virements à identifier", soldeDebiteurXOF: 3_800_000, soldeCréditeurXOF: 0 },
  { compte: "701000", libellé: "Ventes de marchandises", soldeDebiteurXOF: 0, soldeCréditeurXOF: 120_000_000 },
];

const DEMO_JOURNAL: ÉcritureJournal[] = [
  { numéro: 1, date: "2026-10-01", compte: "411100", libellé: "Facture CL-01", débitXOF: 1_180_000, créditXOF: 0 },
  { numéro: 2, date: "2026-10-03", compte: "411100", libellé: "Facture CL-02", débitXOF: 1_450_000, créditXOF: 0 },
  { numéro: 4, date: "2026-10-08", compte: "401100", libellé: "Achat FOUR-04 (rupture #3)", débitXOF: 0, créditXOF: 920_000 },
  { numéro: 5, date: "2026-10-12", compte: "521000", libellé: "Règlement banque", débitXOF: 1_800_000, créditXOF: 0 },
  { numéro: 6, date: "2026-10-15", compte: "401100", libellé: "Achat FOUR-04 Bis (Doublon suspect)", débitXOF: 0, créditXOF: 920_000 },
];

export default function RevisionIaPage() {
  const [resultat, setResultat] = useState<RésultatRevisionComptable>(() =>
    réaliserRevisionComptable(DEMO_BALANCE, DEMO_JOURNAL)
  );
  const [loading, setLoading] = useState(false);

  const lancerRevision = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/comptabilite/revision-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balance: DEMO_BALANCE, écritures: DEMO_JOURNAL }),
      });
      if (!res.ok) throw new Error("API indisponible");
      setResultat((await res.json()) as RésultatRevisionComptable);
    } catch {
      setResultat(réaliserRevisionComptable(DEMO_BALANCE, DEMO_JOURNAL));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/comptabilite/cloture-mensuelle"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la Comptabilité
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-violet-500/20 text-violet-400 border border-violet-500/30">
              AUDIT &amp; RÉVISION ASSISTÉE SYSCOHADA
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Révision Comptable Assistée par IA
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Détection des comptes d&apos;attente 471, tiers inversés, ruptures de séquence, loi de Benford et génération de feuilles de travail
          </p>
        </div>
        <button
          type="button"
          onClick={lancerRevision}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center gap-2 shrink-0"
        >
          <BrainCircuit className="w-4 h-4" />
          {loading ? "Analyse..." : "Lancer la révision IA"}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Score qualité comptable</div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              resultat.scoreQualitéComptable >= 80
                ? "text-emerald-400"
                : resultat.scoreQualitéComptable >= 50
                  ? "text-amber-400"
                  : "text-rose-400"
            }`}
          >
            {resultat.scoreQualitéComptable} / 100
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Anomalies critiques</div>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1">
            {resultat.résumé.critique}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Anomalies élevées / moyennes</div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {resultat.résumé.élevé} / {resultat.résumé.moyen}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Feuilles de travail générées</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
            {resultat.feuillesTravail.length}
          </div>
        </div>
      </div>

      {/* Anomalies détectées */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <h3 className="text-sm font-bold text-white">
            Anomalies détectées ({resultat.anomalies.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Risque</th>
                <th className="px-4 py-3">Compte</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Montant</th>
                <th className="px-4 py-3">Description &amp; Recommandation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {resultat.anomalies.map((a, i) => (
                <tr key={i} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        a.risque === "CRITIQUE" || a.risque === "ÉLEVÉ"
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                          : a.risque === "MOYEN"
                            ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                            : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {a.risque}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-emerald-400">{a.compte}</td>
                  <td className="px-4 py-3 font-mono text-slate-300">{a.type}</td>
                  <td className="px-4 py-3 text-right font-mono text-white">
                    {a.montantXOF > 0 ? `${a.montantXOF.toLocaleString("fr-FR")} XOF` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-200">{a.description}</div>
                    <div className="text-[11px] text-emerald-400 mt-0.5">{a.recommandation}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Feuilles de travail */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {resultat.feuillesTravail.map((ft) => (
          <div key={ft.référence} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-cyan-400">{ft.référence}</span>
              <FileSpreadsheet className="w-4 h-4 text-slate-400" />
            </div>
            <h4 className="text-sm font-bold text-white">{ft.titre}</h4>
            <p className="text-xs text-slate-400">{ft.conclusion}</p>
            <div className="text-xs font-mono text-amber-400">
              {ft.anomalies.length} point(s) relevé(s)
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
