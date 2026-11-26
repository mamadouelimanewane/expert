"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Landmark,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Zap,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Sliders,
  DollarSign,
  FileCheck,
} from "lucide-react";
import {
  reconcilierTransactionsZeroTouch,
  calculerSyntheseRapprochement,
  type TransactionBancaireLigne,
  type EcritureComptableAttente,
  type PropositionRapprochement,
} from "@/lib/ohada/rapprochement-zero-touch";

const TRANSACTIONS_DEMO: TransactionBancaireLigne[] = [
  {
    id: "tx-01",
    dateTransaction: "2025-05-18",
    libelle: "VIR RECU SODECI CI REGLEMENT FACTURE FAC-889",
    montantDebitXOF: 0,
    montantCreditXOF: 450_000,
    compteTresorerie: "521100",
  },
  {
    id: "tx-02",
    dateTransaction: "2025-05-18",
    libelle: "WAVE PAIEMENT RECU PHARMACIE DU PORT REF FAC-404",
    montantDebitXOF: 0,
    montantCreditXOF: 198_000,
    compteTresorerie: "582100",
  },
  {
    id: "tx-03",
    dateTransaction: "2025-05-17",
    libelle: "VIR DIRECTION DES DOUANES PRESTATION REF FAC-550",
    montantDebitXOF: 0,
    montantCreditXOF: 950_000,
    compteTresorerie: "521100",
  },
  {
    id: "tx-04",
    dateTransaction: "2025-05-17",
    libelle: "ORANGE MONEY RECU SUPERMARCHE DU PLATEAU",
    montantDebitXOF: 0,
    montantCreditXOF: 297_000,
    compteTresorerie: "582100",
  },
  {
    id: "tx-05",
    dateTransaction: "2025-05-16",
    libelle: "PRELEVEMENT COMMISSION MENSUELLE BANQUE SGBS",
    montantDebitXOF: 15_000,
    montantCreditXOF: 0,
    compteTresorerie: "521100",
  },
];

const ECRITURES_ATTENTE_DEMO: EcritureComptableAttente[] = [
  {
    id: "ec-01",
    numeroPiece: "FAC-889",
    tiersNom: "SODECI",
    compteTiers: "411100",
    montantAttenduXOF: 450_000,
    sens: "CREDIT",
    estPrestationServiceSoumiseBRS: false,
    tauxBRS: 0,
  },
  {
    id: "ec-02",
    numeroPiece: "FAC-404",
    tiersNom: "PHARMACIE DU PORT",
    compteTiers: "411100",
    montantAttenduXOF: 200_000,
    sens: "CREDIT",
    estPrestationServiceSoumiseBRS: false,
    tauxBRS: 0,
  },
  {
    id: "ec-03",
    numeroPiece: "FAC-550",
    tiersNom: "DIRECTION DES DOUANES",
    compteTiers: "411100",
    montantAttenduXOF: 1_000_000,
    sens: "CREDIT",
    estPrestationServiceSoumiseBRS: true,
    tauxBRS: 0.05,
  },
  {
    id: "ec-04",
    numeroPiece: "FAC-312",
    tiersNom: "SUPERMARCHE DU PLATEAU",
    compteTiers: "411100",
    montantAttenduXOF: 300_000,
    sens: "CREDIT",
    estPrestationServiceSoumiseBRS: false,
    tauxBRS: 0,
  },
];

export default function RapprochementZeroTouchPage() {
  const [transactions, setTransactions] = useState<TransactionBancaireLigne[]>(TRANSACTIONS_DEMO);
  const [ecritures, setEcritures] = useState<EcritureComptableAttente[]>(ECRITURES_ATTENTE_DEMO);
  const [notification, setNotification] = useState<string | null>(null);
  const [propositionSelectionnee, setPropositionSelectionnee] = useState<PropositionRapprochement | null>(null);

  const propositions = reconcilierTransactionsZeroTouch(transactions, ecritures);
  const synthese = calculerSyntheseRapprochement(transactions, propositions);

  const handleToutValider = () => {
    setNotification(
      `Succès : ${propositions.length} écritures rapprochées et intégrées avec imputation des frais et de la retenue BRS !`
    );
    setTimeout(() => setNotification(null), 4500);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={12} />
                IA Zero-Touch 98%
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                Gestion BRS & Mobile Money SYSCOHADA
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Rapprochement Bancaire & Mobile Money "Zero-Touch"
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Rapprochement automatique instantané avec détection intelligente des commissions Wave/Orange (6318) et retenues BRS 5% (4472).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleToutValider}
              className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-sm transition"
            >
              <Zap size={14} />
              Tout Valider en 1 Clic
            </button>
            <Link
              href="/cockpit"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition"
            >
              ← Cockpit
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
            <span className="text-xs font-semibold uppercase tracking-wider">Taux Rapprochement Auto</span>
            <Zap size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{synthese.tauxRapprochementAutoPourcent}%</div>
          <div className="text-xs text-slate-500 mt-1">
            {synthese.transactionsAutoValidees} validables sans action manuelle
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Volume des Flux</span>
            <DollarSign size={18} className="text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {synthese.totalMontantFluxXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">{synthese.totalTransactions} lignes analysées</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Frais Détectés (6318)</span>
            <Smartphone size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-600">
            {synthese.totalCommissionsDetecteesXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Commissions Wave & Orange isolées</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Retenues BRS (4472)</span>
            <ShieldCheck size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {synthese.totalBrsDetecteeXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Crédit d'impôt automatique</div>
        </div>
      </div>

      {/* Main Matching Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left List of Matches */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Lignes Rapprochées & Matchs Détectés ({propositions.length})
              </h2>
              <span className="text-xs text-slate-500">Confiance {">"} 85%</span>
            </div>

            <div className="divide-y divide-slate-100">
              {propositions.map((p) => {
                const isSelected = p.transactionId === propositionSelectionnee?.transactionId;

                return (
                  <div
                    key={p.transactionId}
                    onClick={() => setPropositionSelectionnee(p)}
                    className={`p-4 cursor-pointer transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected ? "bg-emerald-50/70 border-l-4 border-emerald-600" : "hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{p.libelleTransaction}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            p.typeEcart === "EXACT"
                              ? "bg-emerald-100 text-emerald-800"
                              : p.typeEcart === "COMMISSION_MOBILE_MONEY"
                              ? "bg-indigo-100 text-indigo-800"
                              : p.typeEcart === "RETENUE_BRS"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          {p.typeEcart.replace(/_/g, " ")}
                        </span>

                        {p.fraisCommissionsImputesXOF > 0 && (
                          <span className="text-[10px] text-indigo-700 bg-indigo-50 font-semibold px-2 py-0.5 rounded">
                            Frais: -{p.fraisCommissionsImputesXOF.toLocaleString("fr-FR")} F
                          </span>
                        )}

                        {p.retenueBrsImputeeXOF > 0 && (
                          <span className="text-[10px] text-amber-700 bg-amber-50 font-semibold px-2 py-0.5 rounded">
                            BRS: -{p.retenueBrsImputeeXOF.toLocaleString("fr-FR")} F
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-900">
                        {p.montantTransactionXOF.toLocaleString("fr-FR")} XOF
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Attendu: {p.montantInitialAttenduXOF.toLocaleString("fr-FR")} F
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Detail: Balancing Entry Preview */}
        <div className="lg:col-span-5 space-y-6">
          {propositionSelectionnee ? (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Détail de l'Apurement SYSCOHADA
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                    Score de Confiance IA : {propositionSelectionnee.scoreConfiance}%
                  </h3>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Équilibré
                </span>
              </div>

              {/* Écriture */}
              <div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-100 text-slate-600 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-2 px-2.5">Compte</th>
                      <th className="py-2 px-2.5">Libellé</th>
                      <th className="py-2 px-2.5 text-right">Débit</th>
                      <th className="py-2 px-2.5 text-right">Crédit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {propositionSelectionnee.ecritureEquilibrageSuggeree.map((l, i) => (
                      <tr key={i}>
                        <td className="py-2 px-2.5 font-mono font-bold text-slate-900">{l.compte}</td>
                        <td className="py-2 px-2.5 text-slate-600">{l.intitule}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-900">
                          {l.debit > 0 ? l.debit.toLocaleString("fr-FR") : "-"}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-slate-900">
                          {l.credit > 0 ? l.credit.toLocaleString("fr-FR") : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setNotification("Ligne validée et lettrée au grand livre !");
                    setTimeout(() => setNotification(null), 3000);
                  }}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <CheckCircle2 size={14} />
                  Valider et Lettrer au Grand Livre
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-200 text-center">
              <Landmark size={32} className="mx-auto text-slate-300 mb-2" />
              <h3 className="text-sm font-bold text-slate-700">Sélectionnez une transaction</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                Visualisez la proposition de lettrage avec imputation des frais de commission et de la retenue BRS.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
