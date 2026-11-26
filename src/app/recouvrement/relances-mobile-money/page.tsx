"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  Smartphone,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  TrendingDown,
  DollarSign,
  Sparkles,
} from "lucide-react";
import {
  genererScenariosRelances,
  calculerSyntheseRecouvrement,
  type FactureClientCreance,
  type ScenarioRelanceGenere,
} from "@/lib/ohada/relance-paiement-mobile-money";

const CREANCES_DEMO: FactureClientCreance[] = [
  {
    id: "fac-01",
    numeroFacture: "FAC-2025-018",
    clientNom: "COMPAGNIE COMMERCIALE DU SAHEL",
    clientTelephone: "+221 77 456 12 34",
    clientEmail: "comptabilite@sahel-commerce.sn",
    dateEmission: "2025-04-10",
    dateEcheance: "2025-05-10",
    montantTTCXOF: 1_450_000,
    montantRestantDuXOF: 1_450_000,
    joursRetard: 12,
  },
  {
    id: "fac-02",
    numeroFacture: "FAC-2025-011",
    clientNom: "IVOIRE LOGISTIQUE & TRANSIT",
    clientTelephone: "+225 07 11 22 33",
    clientEmail: "direction@ivoire-logistique.ci",
    dateEmission: "2025-03-15",
    dateEcheance: "2025-04-15",
    montantTTCXOF: 3_800_000,
    montantRestantDuXOF: 3_800_000,
    joursRetard: 37,
  },
  {
    id: "fac-03",
    numeroFacture: "FAC-2025-004",
    clientNom: "BATIMENT & TRAVAUX PUBLICS BENIN",
    clientTelephone: "+229 97 00 11 22",
    clientEmail: "finance@btp-benin.bj",
    dateEmission: "2025-01-20",
    dateEcheance: "2025-02-28",
    montantTTCXOF: 6_200_000,
    montantRestantDuXOF: 6_200_000,
    joursRetard: 83,
  },
  {
    id: "fac-04",
    numeroFacture: "FAC-2025-029",
    clientNom: "PHARMACIE DE LA CORNICHE",
    clientTelephone: "+221 78 888 99 00",
    clientEmail: "contact@pharmacie-corniche.sn",
    dateEmission: "2025-05-01",
    dateEcheance: "2025-05-31",
    montantTTCXOF: 750_000,
    montantRestantDuXOF: 750_000,
    joursRetard: 0,
  },
];

export default function RelancesMobileMoneyPage() {
  const [creances, setCreances] = useState<FactureClientCreance[]>(CREANCES_DEMO);
  const [scenarioActif, setScenarioActif] = useState<ScenarioRelanceGenere | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const synthese = calculerSyntheseRecouvrement(creances, "2025-05-22");
  const scenarios = genererScenariosRelances(creances, "2025-05-22");

  const copierTexte = (texte: string, label: string) => {
    navigator.clipboard.writeText(texte);
    setNotification(`${label} copié dans le presse-papier !`);
    setTimeout(() => setNotification(null), 3500);
  };

  const handleSimulerReglement = (factureId: string) => {
    const maj = creances.map((c) =>
      c.id === factureId ? { ...c, montantRestantDuXOF: 0 } : c
    );
    setCreances(maj);
    setScenarioActif(null);
    setNotification("Paiement Mobile Money reçu instantanément ! Créance soldée.");
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      {/* Top Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Smartphone size={12} />
                Recouvrement Mobile Money
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                AUPSRVE OHADA (Art. 1-2)
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Relances Intelligentes & Liens de Paiement Mobile Direct
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Accélérez vos encaissements : liens de règlement Wave / Orange / MTN intégrés dans vos relances WhatsApp.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition"
            >
              ← Retour au Cockpit
            </Link>
          </div>
        </div>
      </div>

      {notification && (
        <div className="max-w-7xl mx-auto mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 shadow-sm text-sm">
          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Créances Échues</span>
            <AlertTriangle size={18} className="text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600">
            {synthese.totalEchuesXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">{synthese.nombreFacturesEchues} factures en retard</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Potentiel Cash Rapide</span>
            <DollarSign size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {synthese.potentielEncaissementRapideXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Recouvrable par Mobile Money sous 7j</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">DSO Estimé</span>
            <Clock size={18} className="text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{synthese.dsoMoyenJours} jours</div>
          <div className="text-xs text-slate-500 mt-1">Délai moyen d'encaissement</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Portefeuille</span>
            <CreditCard size={18} className="text-slate-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {synthese.totalCreancesXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Compte 411 Clients</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Aging Balance & Receivables List */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Portefeuille Créances & Scénarios AUPSRVE
              </h2>
              <span className="text-xs text-emerald-600 font-medium">Lien direct Wave/OM actif</span>
            </div>

            <div className="divide-y divide-slate-100">
              {creances.map((c) => {
                const scenario = scenarios.find((s) => s.factureId === c.id);
                const estSolde = c.montantRestantDuXOF === 0;

                return (
                  <div key={c.id} className="p-4 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{c.clientNom}</span>
                        {estSolde ? (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                            Soldée
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              scenario?.niveau === "NIVEAU_1_RAPPEL"
                                ? "bg-blue-100 text-blue-800"
                                : scenario?.niveau === "NIVEAU_2_FERME"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {scenario?.niveau.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                        <span>{c.numeroFacture}</span>
                        <span>•</span>
                        <span>{c.clientTelephone}</span>
                        <span>•</span>
                        <span className={c.joursRetard > 0 && !estSolde ? "text-rose-600 font-semibold" : ""}>
                          {estSolde ? "Réglé" : `${c.joursRetard}j de retard`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="text-right">
                        <div className="text-xs font-bold text-slate-900">
                          {c.montantRestantDuXOF.toLocaleString("fr-FR")} XOF
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Échéance {c.dateEcheance}
                        </div>
                      </div>

                      {!estSolde && scenario && (
                        <button
                          type="button"
                          onClick={() => setScenarioActif(scenario)}
                          className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 flex items-center gap-1 transition"
                        >
                          <Send size={12} />
                          Relancer
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Active Relance Detail & Message Preview */}
        <div className="lg:col-span-5 space-y-6">
          {scenarioActif ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Aperçu Relance Multi-Canal
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{scenarioActif.clientNom}</h3>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg">
                  {scenarioActif.operateurRecommande}
                </span>
              </div>

              {scenarioActif.baseJuridiqueAupsrve && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                  <ShieldAlert size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Base Juridique : </span>
                    {scenarioActif.baseJuridiqueAupsrve}
                  </div>
                </div>
              )}

              {/* Message WhatsApp Box */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Message WhatsApp & SMS Prêt à l'envoi
                </label>
                <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl text-xs text-slate-700 font-mono leading-relaxed">
                  {scenarioActif.messagePersonnalise}
                </div>
              </div>

              {/* Lien direct de paiement */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Lien de Paiement Mobile Money Direct
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={scenarioActif.lienPaiementMobileMoney}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => copierTexte(scenarioActif.lienPaiementMobileMoney, "Lien de paiement")}
                    className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                    title="Copier le lien"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => copierTexte(scenarioActif.messagePersonnalise, "Message de relance")}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <Send size={14} />
                  Copier et Envoyer sur WhatsApp
                </button>

                <button
                  type="button"
                  onClick={() => handleSimulerReglement(scenarioActif.factureId)}
                  className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  Simuler la Réception du Paiement
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-200 text-center">
              <Smartphone size={32} className="mx-auto text-slate-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-700">Sélectionnez une créance</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                Cliquez sur « Relancer » pour générer le lien de paiement Wave/Orange Money et le texte conforme AUPSRVE.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
