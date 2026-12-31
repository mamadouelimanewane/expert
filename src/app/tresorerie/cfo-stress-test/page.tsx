"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
import { useState } from "react";
import Link from "next/link";
import {
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  ShieldAlert,
  ArrowRight,
  Sliders,
  Sparkles,
  Zap,
  Clock,
  Compass,
  FileSpreadsheet,
} from "lucide-react";
import {
  executerStressTestTresorerie,
  type FluxHebdomadairePrevu,
  type StressTestScenarioParametres,
} from "@/lib/ohada/cfo-stress-test-tresorerie";

const FLUX_BASE_DEMO: FluxHebdomadairePrevu[] = [
  { semaine: "S1", dateDebut: "2025-06-02", encaissementsAttendusXOF: 18_000_000, decaissementsAttendusXOF: 14_000_000 },
  { semaine: "S2", dateDebut: "2025-06-09", encaissementsAttendusXOF: 15_000_000, decaissementsAttendusXOF: 12_000_000 },
  { semaine: "S3", dateDebut: "2025-06-16", encaissementsAttendusXOF: 22_000_000, decaissementsAttendusXOF: 28_000_000, partDecaissementsEnDevisesUSD: 16_000_000 },
  { semaine: "S4", dateDebut: "2025-06-23", encaissementsAttendusXOF: 12_000_000, decaissementsAttendusXOF: 10_000_000 },
  { semaine: "S5", dateDebut: "2025-06-30", encaissementsAttendusXOF: 25_000_000, decaissementsAttendusXOF: 20_000_000 },
  { semaine: "S6", dateDebut: "2025-07-07", encaissementsAttendusXOF: 14_000_000, decaissementsAttendusXOF: 15_000_000 },
  { semaine: "S7", dateDebut: "2025-07-14", encaissementsAttendusXOF: 19_000_000, decaissementsAttendusXOF: 13_000_000 },
  { semaine: "S8", dateDebut: "2025-07-21", encaissementsAttendusXOF: 16_000_000, decaissementsAttendusXOF: 14_000_000 },
];

export default function CfoStressTestPage() {
  const [soldeInitial, setSoldeInitial] = useState(25_000_000);
  const [seuilSecurite, setSeuilSecurite] = useState(10_000_000);
  const [retardClientMontant, setRetardClientMontant] = useState(15_000_000);
  const [retardClientSemaines, setRetardClientSemaines] = useState(3);
  const [hausseDollar, setHausseDollar] = useState(8);
  const [investissementCapex, setInvestissementCapex] = useState(5_000_000);
  const [nouveauxSalaires, setNouveauxSalaires] = useState(2_000_000);

  const params: StressTestScenarioParametres = {
    soldeInitialXOF: soldeInitial,
    seuilSecuriteMinimumXOF: seuilSecurite,
    retardClientMajeurMontantXOF: retardClientMontant,
    retardClientNombreSemaines: retardClientSemaines,
    hausseCoursDeviseUSDPercent: hausseDollar,
    investissementImmediatCapexXOF: investissementCapex,
    recrutementMasseSalarialeMensuelleXOF: nouveauxSalaires,
  };

  const rapport = executerStressTestTresorerie(FLUX_BASE_DEMO, params);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      <BandeauExemple texte="Les flux hebdomadaires sont inventés pour montrer la méthode." lien={{ href: "/analysis/cash-forecast-13s", libelle: "Prévision de trésorerie sur les données d'un dossier" }} />
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={12} />
                CFO Virtuel & Scénarios Agicap
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                Trésorerie Prédictive & Forex USD
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Stress-Test de Trésorerie Dynamique & Cash Runway
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Simulez l'impact d'un impayé client, d'une hausse du dollar ou d'un investissement immédiat sur votre courbe de cash.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition"
            >
              ← Cockpit
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Point Bas Trésorerie</span>
            <Compass size={18} className={rapport.soldeLePlusBasXOF < 0 ? "text-rose-600" : "text-emerald-600"} />
          </div>
          <div
            className={`text-2xl font-bold ${
              rapport.soldeLePlusBasXOF < 0 ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {rapport.soldeLePlusBasXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Atteint en semaine {rapport.semainePointBas}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Cash Runway</span>
            <Clock size={18} className="text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {rapport.cashRunwaySemaines} semaines
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {rapport.semaineRuptureCash ? `Rupture en ${rapport.semaineRuptureCash}` : "Aucune rupture de cash"}
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Surcoût Forex (+{hausseDollar}% USD)</span>
            <DollarSign size={18} className="text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">
            +{rapport.surcoutDeviseForexXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Impact sur achats importations</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Besoin Financement</span>
            <AlertTriangle size={18} className="text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {rapport.deficitTresorerieMaxXOF > 0
              ? `${rapport.deficitTresorerieMaxXOF.toLocaleString("fr-FR")} XOF`
              : "0 XOF"}
          </div>
          <div className="text-xs text-slate-500 mt-1">Facilité de caisse recommandée</div>
        </div>
      </div>

      {/* Main Grid: Stress Simulator Controls + Projected Timeline */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Interactive Stress Controls */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-slate-900 font-bold text-sm">
              <Sliders size={16} className="text-emerald-600" />
              <span>Paramètres du Stress-Test de Crise</span>
            </div>

            {/* Retard Client */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Impayé / Retard Client Majeur</span>
                <span className="font-mono text-emerald-700 font-bold">
                  {retardClientMontant.toLocaleString("fr-FR")} XOF ({retardClientSemaines} sem.)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30_000_000}
                step={1_000_000}
                value={retardClientMontant}
                onChange={(e) => setRetardClientMontant(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            {/* Choc Forex */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hausse du Cours Dollar USD</span>
                <span className="font-mono text-amber-700 font-bold">+{hausseDollar}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                step={1}
                value={hausseDollar}
                onChange={(e) => setHausseDollar(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>

            {/* Investissement CapEx */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Achat Matériel CapEx Imprévu</span>
                <span className="font-mono text-slate-900 font-bold">
                  {investissementCapex.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={20_000_000}
                step={1_000_000}
                value={investissementCapex}
                onChange={(e) => setInvestissementCapex(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            {/* Nouveaux Salaires */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Recrutement Salaires / Mois</span>
                <span className="font-mono text-slate-900 font-bold">
                  {nouveauxSalaires.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10_000_000}
                step={500_000}
                value={nouveauxSalaires}
                onChange={(e) => setNouveauxSalaires(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            {/* Seuil de Sécurité */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Seuil Minimum de Sécurité</span>
                <span className="font-mono text-slate-900 font-bold">
                  {seuilSecurite.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <input
                type="range"
                min={2_000_000}
                max={25_000_000}
                step={1_000_000}
                value={seuilSecurite}
                onChange={(e) => setSeuilSecurite(Number(e.target.value))}
                className="w-full accent-slate-600"
              />
            </div>
          </div>

          {/* CFO Recommandations Box */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 text-slate-900 font-bold text-sm">
              <Sparkles size={16} className="text-emerald-600" />
              <span>Diagnostic & Recommandations du CFO Virtuel</span>
            </div>

            <div className="space-y-2">
              {rapport.recommandationsCfoNarratives.map((rec, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-xs leading-relaxed flex items-start gap-2.5 ${
                    rec.includes("ALERTE")
                      ? "bg-rose-50 border border-rose-200 text-rose-800"
                      : rec.includes("VIGILANCE")
                      ? "bg-amber-50 border border-amber-200 text-amber-800"
                      : "bg-emerald-50 border border-emerald-200 text-emerald-800"
                  }`}
                >
                  <span className="font-bold mt-0.5">•</span>
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Weekly Projected Cash Timeline */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Projection Hebdomadaire du Solde de Trésorerie
              </h2>
              <span className="text-xs text-slate-400">8 Semaines Glissantes</span>
            </div>

            <div className="space-y-3">
              {rapport.projectionSemaines.map((sem) => {
                const estNegatif = sem.soldeFinXOF < 0;
                const sousSeuil = sem.enDessousSeuilSecurite;

                return (
                  <div
                    key={sem.semaine}
                    className={`p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      estNegatif
                        ? "bg-rose-50/70 border-rose-200 text-rose-900"
                        : sousSeuil
                        ? "bg-amber-50/50 border-amber-200 text-amber-900"
                        : "bg-slate-50 border-slate-100 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-700 shadow-sm">
                        {sem.semaine}
                      </span>
                      <div>
                        <div className="text-xs font-bold">
                          {estNegatif ? "Alerte Découvert" : sousSeuil ? "Sous Seuil Sécurité" : "Position Confortable"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Encaissement: +{sem.encaissementsAjustesXOF.toLocaleString("fr-FR")} F • Décaissement: -{sem.decaissementsAjustesXOF.toLocaleString("fr-FR")} F
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className={`text-sm font-mono font-extrabold ${
                          estNegatif ? "text-rose-600" : "text-slate-900"
                        }`}
                      >
                        {sem.soldeFinXOF.toLocaleString("fr-FR")} XOF
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Flux net: {sem.fluxNetXOF >= 0 ? "+" : ""}{sem.fluxNetXOF.toLocaleString("fr-FR")} F
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
