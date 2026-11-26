"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import {
  auditerRemunerationsDirigeants,
  type ContexteSocieteAudit,
  type FormeJuridiqueSociete,
  type SyntheseAuditRemunerations,
} from "@/lib/ohada/audit-remunerations-dirigeants";

const CONTEXTE_DEMO: ContexteSocieteAudit = {
  formeJuridique: "SA_AVEC_DG",
  pays: "Sénégal",
  chiffreAffairesAnnuelXOF: 350_000_000,
  masseSalarialeGlobaleXOF: 95_000_000,
  resultatNetAnnuelXOF: 18_000_000,
  dividendesDistribuesXOF: 5_000_000,
  dirigeants: [
    {
      nomDirigeant: "Directeur Général Statutaire",
      qualite: "DIRECTEUR_GENERAL_SA",
      salaireFixeAnnuelXOF: 36_000_000,
      partVariableXOF: 12_000_000,
      avantagesEnNatureEstimesXOF: 14_000_000,
      indemnitesFonctionJetonsPresenceXOF: 4_000_000,
      fraisMissionDeplacementDeclaresXOF: 18_500_000,
      primesExceptionnellesXOF: 15_000_000,
    },
  ],
};

export default function AuditRemunerationsPage() {
  const [contexte, setContexte] = useState<ContexteSocieteAudit>(CONTEXTE_DEMO);
  const [rapport, setRapport] = useState<SyntheseAuditRemunerations>(() =>
    auditerRemunerationsDirigeants(CONTEXTE_DEMO)
  );
  const [loading, setLoading] = useState(false);

  const lancerAudit = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/audit/remunerations-dirigeants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contexte }),
      });
      if (res.ok) {
        const data = await res.json();
        setRapport(data);
      } else {
        setRapport(auditerRemunerationsDirigeants(contexte));
      }
    } catch {
      setRapport(auditerRemunerationsDirigeants(contexte));
    } finally {
      setLoading(false);
    }
  };

  const dirigeant = contexte.dirigeants[0];

  const updateDirigeant = (field: string, val: number) => {
    setContexte({
      ...contexte,
      dirigeants: [{ ...dirigeant, [field]: val }],
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/audit/dossier-complet"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour au Dossier d&apos;Audit
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
              AUDIT FORENSIQUE &amp; GOUVERNANCE OHADA
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              AUSCGIE Art. 438, 480 &amp; CGI
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Audit Forensique des Rémunérations &amp; Avantages des Dirigeants
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Détection des rémunérations excessives, conventions réglementées, plafonds fiscaux d&apos;avantages et risques d&apos;abus de biens sociaux
          </p>
        </div>
        <button
          type="button"
          onClick={lancerAudit}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {loading ? "Audit en cours..." : "Exécuter les diligences"}
        </button>
      </div>

      {/* Formulaire Contexte Entreprise & Mandataire */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Données de la Société
          </h2>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Forme juridique</label>
            <select
              value={contexte.formeJuridique}
              onChange={(e) =>
                setContexte({ ...contexte, formeJuridique: e.target.value as FormeJuridiqueSociete })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
            >
              <option value="SA_AVEC_DG">Société Anonyme (SA avec DG)</option>
              <option value="SARL">SARL / SARL U</option>
              <option value="SAS">SAS / SAS U</option>
              <option value="SA_AVEC_ADMINISTRATEUR_GENERAL">SA avec Administrateur Général</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Chiffre d&apos;Affaires Annuel (XOF)</label>
            <input
              type="number"
              value={contexte.chiffreAffairesAnnuelXOF}
              onChange={(e) =>
                setContexte({ ...contexte, chiffreAffairesAnnuelXOF: Number(e.target.value) || 0 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Masse salariale totale (XOF)</label>
            <input
              type="number"
              value={contexte.masseSalarialeGlobaleXOF}
              onChange={(e) =>
                setContexte({ ...contexte, masseSalarialeGlobaleXOF: Number(e.target.value) || 0 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
            Rémunérations &amp; Avantages Déclarés du Dirigeant Principal
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Salaire fixe annuel (XOF)</label>
              <input
                type="number"
                value={dirigeant.salaireFixeAnnuelXOF}
                onChange={(e) => updateDirigeant("salaireFixeAnnuelXOF", Number(e.target.value) || 0)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Part variable (XOF)</label>
              <input
                type="number"
                value={dirigeant.partVariableXOF}
                onChange={(e) => updateDirigeant("partVariableXOF", Number(e.target.value) || 0)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Avantages en nature (XOF)</label>
              <input
                type="number"
                value={dirigeant.avantagesEnNatureEstimesXOF}
                onChange={(e) =>
                  updateDirigeant("avantagesEnNatureEstimesXOF", Number(e.target.value) || 0)
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Frais mission déclarés (XOF)</label>
              <input
                type="number"
                value={dirigeant.fraisMissionDeplacementDeclaresXOF}
                onChange={(e) =>
                  updateDirigeant("fraisMissionDeplacementDeclaresXOF", Number(e.target.value) || 0)
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primes exceptionnelles (XOF)</label>
              <input
                type="number"
                value={dirigeant.primesExceptionnellesXOF}
                onChange={(e) =>
                  updateDirigeant("primesExceptionnellesXOF", Number(e.target.value) || 0)
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Jetons / Indemnités (XOF)</label>
              <input
                type="number"
                value={dirigeant.indemnitesFonctionJetonsPresenceXOF}
                onChange={(e) =>
                  updateDirigeant("indemnitesFonctionJetonsPresenceXOF", Number(e.target.value) || 0)
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Cartes KPI Ratios & Avis CAC */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Total Rémunération Annuelle</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">
            {rapport.totalRemunerationsGlobalXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {rapport.partRemunerationSurCA_pct}% du CA annuel
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Score Gouvernance / Transparence</div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              rapport.scoreTransparenceGouvernance >= 80
                ? "text-emerald-400"
                : rapport.scoreTransparenceGouvernance >= 50
                  ? "text-amber-400"
                  : "text-rose-400"
            }`}
          >
            {rapport.scoreTransparenceGouvernance} / 100
          </div>
          <div className="text-xs text-slate-500 mt-1">Standards commissariat aux comptes</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Avis Global de la Mission</div>
          <div className="mt-2">
            <span
              className={`px-2.5 py-1 rounded text-xs font-bold ${
                rapport.avisGlobalCAC === "FAVORABLE"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : rapport.avisGlobalCAC === "RESERVES_SIGNIFICATIVES"
                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                    : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
              }`}
            >
              {rapport.avisGlobalCAC.replace(/_/g, " ")}
            </span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Risque Réintégration Fiscale</div>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1">
            {rapport.montantTotalReintegrationsFiscalesPotentiellesXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">Charges non déductibles à réintégrer</div>
        </div>
      </div>

      {/* Tableau des Constats et Alertes Forensiques */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" /> Constats d&apos;Audit &amp; Alertes
            Réglementaires ({rapport.constats.length})
          </h3>
        </div>
        {rapport.constats.length === 0 ? (
          <div className="p-6 text-center text-xs text-emerald-400 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Aucun risque significatif d&apos;abus ou de
            dépassement fiscal identifié. Rémunérations conformes.
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {rapport.constats.map((c, i) => (
              <div key={i} className="p-4 space-y-2 hover:bg-slate-800/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        c.statut === "NON_CONFORME_RISQUE_ABUS"
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                          : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      }`}
                    >
                      {c.statut.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs font-bold text-white">{c.titre}</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-amber-400">
                    Montant en jeu : {c.montantEnJeuXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <p className="text-xs text-slate-300">{c.explication}</p>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-400 pt-1">
                  <span>Réf : {c.referenceLegaleOHADA_CGI}</span>
                  <span className="text-emerald-400 font-medium">Action : {c.recommandationCAC}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Feuilles de Travail & Conventions Réglementées */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4" /> Diligences d&apos;Audit CAC Réalisées
          </h3>
          <ul className="space-y-2">
            {rapport.feuilleTravailAudit.diligencesEffectuees.map((d, idx) => (
              <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                <span className="text-emerald-400 font-bold shrink-0">✓</span>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
            <UserCheck className="w-4 h-4" /> Conventions Réglementées à Contrôler en AG
          </h3>
          <ul className="space-y-2">
            {rapport.feuilleTravailAudit.conventionsAReglementer.map((conv, idx) => (
              <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                <span className="text-amber-400 font-bold shrink-0">⚠</span>
                <span>{conv}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
