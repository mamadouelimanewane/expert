"use client";

import { useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Clock,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Users,
  Briefcase,
  FileSpreadsheet,
  ArrowRight,
  ShieldCheck,
  Send,
  Zap,
} from "lucide-react";
import {
  analyserRentabiliteMission,
  calculerSyntheseCabinetPractice,
  COUTS_HORAIRES_STANDARDS,
  type MissionCabinetRentabiliteInput,
  type AnalyseRentabiliteMissionResultat,
} from "@/lib/ohada/practice-management-rentabilite";

const MISSIONS_DEMO: MissionCabinetRentabiliteInput[] = [
  {
    missionId: "mis-01",
    clientNom: "BANQUE RÉGIONALE DU COMMERCE SA",
    typeMission: "COMMISSARIAT_AUX_COMPTES",
    exercice: "2024",
    honorairesFacturesXOF: 18_000_000,
    budgetHeuresAlloue: 220,
    saisiesTemps: [
      { collaborateurNom: "Mamadou Dia", grade: "ASSOCIE", heuresPassees: 35, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.ASSOCIE },
      { collaborateurNom: "Awa Ndiaye", grade: "CHEF_DE_MISSION", heuresPassees: 85, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.CHEF_DE_MISSION },
      { collaborateurNom: "Marie Traoré", grade: "COLLABORATEUR_CONFIRME", heuresPassees: 70, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.COLLABORATEUR_CONFIRME },
    ],
  },
  {
    missionId: "mis-02",
    clientNom: "SOCIÉTÉ AGRO-ALIMENTAIRE DU SUD",
    typeMission: "REVISION_ANNUELLE",
    exercice: "2024",
    honorairesFacturesXOF: 6_500_000,
    budgetHeuresAlloue: 110,
    saisiesTemps: [
      { collaborateurNom: "Awa Ndiaye", grade: "CHEF_DE_MISSION", heuresPassees: 30, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.CHEF_DE_MISSION },
      { collaborateurNom: "Ibrahima Fall", grade: "COLLABORATEUR_CONFIRME", heuresPassees: 75, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.COLLABORATEUR_CONFIRME },
    ],
  },
  {
    missionId: "mis-03",
    clientNom: "DISTRIBUTION GÉNÉRALE & FILS SARL",
    typeMission: "TENUE_COMPTABLE",
    exercice: "2024",
    honorairesFacturesXOF: 2_400_000,
    budgetHeuresAlloue: 80,
    saisiesTemps: [
      { collaborateurNom: "Ibrahima Fall", grade: "COLLABORATEUR_CONFIRME", heuresPassees: 125, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.COLLABORATEUR_CONFIRME },
      { collaborateurNom: "Awa Ndiaye", grade: "CHEF_DE_MISSION", heuresPassees: 25, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.CHEF_DE_MISSION },
    ],
  },
  {
    missionId: "mis-04",
    clientNom: "HOLDING INVESTISSEMENT DAKAR",
    typeMission: "CONSEIL_FISCAL",
    exercice: "2024",
    honorairesFacturesXOF: 5_000_000,
    budgetHeuresAlloue: 40,
    saisiesTemps: [
      { collaborateurNom: "Mamadou Dia", grade: "ASSOCIE", heuresPassees: 22, tauxHoraireCoutInterneXOF: COUTS_HORAIRES_STANDARDS.ASSOCIE },
    ],
  },
];

export default function RentabiliteMissionsPage() {
  const [missions, setMissions] = useState<MissionCabinetRentabiliteInput[]>(MISSIONS_DEMO);
  const [missionActive, setMissionActive] = useState<AnalyseRentabiliteMissionResultat | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  const analyses = missions.map(analyserRentabiliteMission);
  const synthese = calculerSyntheseCabinetPractice(analyses);

  const missionAffichee = missionActive || analyses[0];

  const handleGenererAvenant = (clientNom: string, montant: number) => {
    setNotification(
      `Proposition d'avenant d'honoraires de ${montant.toLocaleString("fr-FR")} XOF générée avec succès pour ${clientNom} !`
    );
    setTimeout(() => setNotification(null), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Briefcase size={12} />
                Practice Management & Rentabilité
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                Normes ONECCA / IFAC
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Rentabilité des Missions & Taux Horaire Effectif
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pilotez la marge brute par dossier, comparez temps budgétés et temps passés et identifiez les missions sous-facturées.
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
            <span className="text-xs font-semibold uppercase tracking-wider">Marge Brute Globale</span>
            <TrendingUp size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {synthese.margeBruteGlobaleXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Taux moyen : {synthese.tauxMargeGlobalPourcent}%</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Chiffre d'Affaires</span>
            <DollarSign size={18} className="text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {synthese.chiffreAffairesTotalXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">{synthese.nombreMissions} missions sous contrat</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Taux Horaire Effectif</span>
            <Clock size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-indigo-600">
            {synthese.tauxHoraireMoyenCabinetXOF.toLocaleString("fr-FR")} XOF/h
          </div>
          <div className="text-xs text-slate-500 mt-1">Total {synthese.totalHeuresCabinet} heures passées</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Dossiers à Réévaluer</span>
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">
            {synthese.missionsDeficitaires + synthese.missionsSousFacturees}
          </div>
          <div className="text-xs text-slate-500 mt-1">{synthese.missionsDeficitaires} en déficit d'heures</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Missions Table */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Suivi de la Rentabilité par Dossier ({analyses.length})
              </h2>
              <span className="text-xs text-slate-400">Cliquez pour voir le détail des temps</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Client & Mission</th>
                    <th className="py-3 px-3 text-center">Heures (Réel / Budg.)</th>
                    <th className="py-3 px-3 text-right">Honoraires</th>
                    <th className="py-3 px-3 text-right">Coût Revient</th>
                    <th className="py-3 px-3 text-center">Marge (%)</th>
                    <th className="py-3 px-3 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyses.map((a) => {
                    const isSelected = a.missionId === missionAffichee?.missionId;

                    return (
                      <tr
                        key={a.missionId}
                        onClick={() => setMissionActive(a)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-emerald-50/70 font-semibold" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{a.clientNom}</div>
                          <div className="text-[11px] text-slate-500">{a.typeMission}</div>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span className="font-mono font-bold text-slate-900">{a.totalHeuresPassees}h</span>
                          <span className="text-slate-400"> / {a.budgetHeuresAlloue}h</span>
                          {a.ecartHeures > 0 && (
                            <div className="text-[10px] text-rose-600 font-bold">+{a.ecartHeures}h</div>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                          {a.honorairesFacturesXOF.toLocaleString("fr-FR")} F
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-600">
                          {a.coutRevientTotalXOF.toLocaleString("fr-FR")} F
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`font-bold ${
                              a.tauxMargeBrutePourcent < 0
                                ? "text-rose-600"
                                : a.tauxMargeBrutePourcent < 30
                                ? "text-amber-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {a.tauxMargeBrutePourcent}%
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              a.statutRentabilite === "EXCELLENTE"
                                ? "bg-emerald-100 text-emerald-800"
                                : a.statutRentabilite === "CONFORME"
                                ? "bg-blue-100 text-blue-800"
                                : a.statutRentabilite === "SOUS_FACTUREE"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {a.statutRentabilite.replace(/_/g, " ")}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Inspection Card & Avenant Action */}
        <div className="lg:col-span-4 space-y-6">
          {missionAffichee && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  Détail du Dossier
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">{missionAffichee.clientNom}</h3>
                <div className="text-xs text-slate-500">{missionAffichee.typeMission}</div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Taux Horaire Réalisé :</span>
                  <span className="font-mono font-bold text-slate-900">
                    {missionAffichee.tauxHoraireMoyenEffectifXOF.toLocaleString("fr-FR")} XOF/h
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Coût Moyen Équipe :</span>
                  <span className="font-mono font-bold text-slate-900">
                    {missionAffichee.coutHoraireMoyenCabinetXOF.toLocaleString("fr-FR")} XOF/h
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-50">
                  <span className="text-slate-500">Marge Brute Dégagée :</span>
                  <span
                    className={`font-mono font-bold ${
                      missionAffichee.margeBruteXOF >= 0 ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {missionAffichee.margeBruteXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
              </div>

              {/* Alert Box if Overbudget */}
              {missionAffichee.propositionAjustementHonoraires && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <AlertTriangle size={14} className="text-amber-600" />
                    <span>Dossier Sous-Facturé Détecté</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    {missionAffichee.propositionAjustementHonoraires.motif}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handleGenererAvenant(
                        missionAffichee.clientNom,
                        missionAffichee.propositionAjustementHonoraires?.montantReajusteSuggereXOF || 0
                      )
                    }
                    className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <Send size={12} />
                    Générer Lettre d'Avenant d'Honoraires
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
