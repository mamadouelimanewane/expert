"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calculator,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Scale,
  ShieldCheck,
  TrendingDown,
  Truck,
  Cpu,
  Factory,
} from "lucide-react";
import {
  retraiterCreditBailSYSCOHADA,
  type ContratCreditBailInput,
  type BilanRetraitementCreditBail,
  type CategorieBienLeasing,
} from "@/lib/ohada/credit-bail-syscohada";

const SCENARIOS_PREDEFINIS: Record<string, ContratCreditBailInput> = {
  TRANSPORT: {
    idContrat: "CB-TRSP-001",
    bailleur: "ALBIOS LEASING CÔTE D'IVOIRE",
    designationBien: "Flotte 2 Camions 20T Mercedes Actros",
    categorieBien: "MATERIEL_TRANSPORT",
    valeurBienNeufXOF: 60_000_000,
    dureeContratMois: 36,
    periodiciteMois: 1,
    redevanceHTXOF: 1_980_000,
    tauxTVAPct: 18,
    depotGarantieXOF: 6_000_000,
    prixOptionAchatXOF: 1_200_000,
    dureeAmortissementEconomiqueAns: 5,
  },
  INDUSTRIEL: {
    idContrat: "CB-IND-002",
    bailleur: "SOCIÉTÉ GÉNÉRALE LEASING SÉNÉGAL",
    designationBien: "Ligne de conditionnement agro-alimentaire",
    categorieBien: "MATERIEL_INDUSTRIEL",
    valeurBienNeufXOF: 120_000_000,
    dureeContratMois: 48,
    periodiciteMois: 1,
    redevanceHTXOF: 3_150_000,
    tauxTVAPct: 18,
    depotGarantieXOF: 12_000_000,
    prixOptionAchatXOF: 3_000_000,
    dureeAmortissementEconomiqueAns: 8,
  },
  INFORMATIQUE: {
    idContrat: "CB-INFO-003",
    bailleur: "CORIS LEASING BURKINA",
    designationBien: "Infrastructure Cloud Privé & Baies SAN",
    categorieBien: "MATERIEL_INFORMATIQUE",
    valeurBienNeufXOF: 25_000_000,
    dureeContratMois: 24,
    periodiciteMois: 1,
    redevanceHTXOF: 1_180_000,
    tauxTVAPct: 18,
    depotGarantieXOF: 2_500_000,
    prixOptionAchatXOF: 500_000,
    dureeAmortissementEconomiqueAns: 3,
  },
};

export default function CreditBailPage() {
  const [contrat, setContrat] = useState<ContratCreditBailInput>(SCENARIOS_PREDEFINIS.TRANSPORT);
  const [bilan, setBilan] = useState<BilanRetraitementCreditBail>(() =>
    retraiterCreditBailSYSCOHADA(SCENARIOS_PREDEFINIS.TRANSPORT)
  );
  const [ongletActif, setOngletActif] = useState<"ECHEANCIER" | "ECRITURES" | "FISCALITE" | "CAC">("ECHEANCIER");
  const [loading, setLoading] = useState(false);

  const appliquerScenario = (cle: string) => {
    const sc = SCENARIOS_PREDEFINIS[cle];
    setContrat(sc);
    setBilan(retraiterCreditBailSYSCOHADA(sc));
  };

  const updateContrat = <K extends keyof ContratCreditBailInput>(
    champ: K,
    valeur: ContratCreditBailInput[K]
  ) => {
    const maj = { ...contrat, [champ]: valeur };
    setContrat(maj);
    setBilan(retraiterCreditBailSYSCOHADA(maj));
  };

  const recalculerAPI = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/comptabilite/credit-bail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contrat }),
      });
      if (res.ok) {
        const data = await res.json();
        setBilan(data);
      } else {
        setBilan(retraiterCreditBailSYSCOHADA(contrat));
      }
    } catch {
      setBilan(retraiterCreditBailSYSCOHADA(contrat));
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
            href="/comptabilite/production"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la Production Comptable
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              AUDCIF ART. 37-38 &amp; SYSCOHADA RÉVISÉ
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Retraitement Obligatoire des Contrats de Crédit-Bail / Leasing
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Simulateur &amp; Moteur de Retraitement Crédit-Bail (Leasing)
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Immobilisation à l&apos;actif (24x), décomposition financière de la dette (172x/672x),
            échéancier d&apos;amortissement actuariel et retraitements fiscaux liasse (Tableau 7/8).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={recalculerAPI}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
          >
            <Calculator className="w-4 h-4" />
            {loading ? "Calcul..." : "Recalculer Actuariat"}
          </button>
        </div>
      </div>

      {/* Raccourcis Scénarios */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-emerald-400" /> Scénarios Métier :
        </span>
        <button
          onClick={() => appliquerScenario("TRANSPORT")}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5"
        >
          <Truck className="w-3.5 h-3.5 text-blue-400" /> Transport (Camions 60M)
        </button>
        <button
          onClick={() => appliquerScenario("INDUSTRIEL")}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5"
        >
          <Factory className="w-3.5 h-3.5 text-amber-400" /> Industrie (Ligne 120M)
        </button>
        <button
          onClick={() => appliquerScenario("INFORMATIQUE")}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5"
        >
          <Cpu className="w-3.5 h-3.5 text-purple-400" /> Informatique (Serveurs 25M)
        </button>
      </div>

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Taux Actuariel Implicite</span>
            <Calculator className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-emerald-400">
            {bilan.tauxActuarielAnnuelPct} % / an
          </div>
          <div className="text-xs text-slate-400">
            {bilan.tauxPeriodiqueRetenuPct} % par période
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Actif Entré au Bilan</span>
            <Scale className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {bilan.valeurEntreeActifXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Compte 24x &amp; Dette 172</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Charges d&apos;Intérêts Totales</span>
            <TrendingDown className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400">
            {bilan.coutFinancierTotalInteretsXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Compte SYSCOHADA 672</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Dotation Annuelle Amort.</span>
            <Calendar className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-purple-400">
            {bilan.dotationAnnuelleAmortissementXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Compte 6813 sur {contrat.dureeAmortissementEconomiqueAns} ans</div>
        </div>
      </div>

      {/* Formulaire de Paramétrage du Contrat */}
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Scale className="w-5 h-5 text-emerald-400" /> Caractéristiques Contractuelles du Crédit-Bail
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Désignation du Bien
            </label>
            <input
              type="text"
              value={contrat.designationBien}
              onChange={(e) => updateContrat("designationBien", e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Catégorie de Bien
            </label>
            <select
              value={contrat.categorieBien}
              onChange={(e) => updateContrat("categorieBien", e.target.value as CategorieBienLeasing)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="MATERIEL_TRANSPORT">Matériel de transport (245)</option>
              <option value="MATERIEL_INDUSTRIEL">Matériel industriel (241)</option>
              <option value="MATERIEL_INFORMATIQUE">Matériel informatique (244)</option>
              <option value="IMMOBILIER_ENTREPRISE">Immobilier d&apos;entreprise (231)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Valeur du Bien Neuf (XOF)
            </label>
            <input
              type="number"
              value={contrat.valeurBienNeufXOF}
              onChange={(e) => updateContrat("valeurBienNeufXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Redevance HT par Période (XOF)
            </label>
            <input
              type="number"
              value={contrat.redevanceHTXOF}
              onChange={(e) => updateContrat("redevanceHTXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Durée Contrat (Mois)
            </label>
            <input
              type="number"
              value={contrat.dureeContratMois}
              onChange={(e) => updateContrat("dureeContratMois", Number(e.target.value) || 12)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Dépôt de Garantie (XOF)
            </label>
            <input
              type="number"
              value={contrat.depotGarantieXOF}
              onChange={(e) => updateContrat("depotGarantieXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Prix Option d&apos;Achat (XOF)
            </label>
            <input
              type="number"
              value={contrat.prixOptionAchatXOF}
              onChange={(e) => updateContrat("prixOptionAchatXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Amort. Économique (Années)
            </label>
            <input
              type="number"
              value={contrat.dureeAmortissementEconomiqueAns}
              onChange={(e) => updateContrat("dureeAmortissementEconomiqueAns", Number(e.target.value) || 1)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Onglets de Restitution */}
      <div className="space-y-4">
        <div className="flex border-b border-slate-800 gap-6 text-sm font-semibold">
          <button
            onClick={() => setOngletActif("ECHEANCIER")}
            className={`pb-3 transition ${
              ongletActif === "ECHEANCIER"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Échéancier Financier &amp; Dette 172 ({bilan.echeancier.length} périodes)
          </button>
          <button
            onClick={() => setOngletActif("ECRITURES")}
            className={`pb-3 transition ${
              ongletActif === "ECRITURES"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Écritures SYSCOHADA (Mise en service &amp; Clôture N)
          </button>
          <button
            onClick={() => setOngletActif("FISCALITE")}
            className={`pb-3 transition ${
              ongletActif === "FISCALITE"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Liasse Fiscale (Tableau 7/8 Retraitements)
          </button>
          <button
            onClick={() => setOngletActif("CAC")}
            className={`pb-3 transition ${
              ongletActif === "CAC"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Recommandations CAC &amp; Annexe
          </button>
        </div>

        {/* Contenu Onglet 1 : Échéancier */}
        {ongletActif === "ECHEANCIER" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base">
                Tableau d&apos;Amortissement Actuariel de l&apos;Emprunt Équivalent
              </h3>
              <span className="text-xs text-slate-400">
                Périodicité mensuelle • Somme loyers : {bilan.sommeTotaleRedevancesHTXOF.toLocaleString("fr-FR")} XOF
              </span>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase sticky top-0 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Période</th>
                    <th className="py-2.5 px-3">Loyer HT</th>
                    <th className="py-2.5 px-3">TVA (18%)</th>
                    <th className="py-2.5 px-3">Loyer TTC</th>
                    <th className="py-2.5 px-3 text-amber-400">Part Intérêt (672)</th>
                    <th className="py-2.5 px-3 text-emerald-400">Amort. Dette (172)</th>
                    <th className="py-2.5 px-3">Capital Restant Dû</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {bilan.echeancier.map((ech) => (
                    <tr key={ech.numeroPeriode} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-semibold text-white">Mois {ech.moisEcheance}</td>
                      <td className="py-2 px-3">{ech.loyerHTXOF.toLocaleString("fr-FR")}</td>
                      <td className="py-2 px-3 text-slate-400">{ech.tvaXOF.toLocaleString("fr-FR")}</td>
                      <td className="py-2 px-3 text-white font-medium">{ech.loyerTTCXOF.toLocaleString("fr-FR")}</td>
                      <td className="py-2 px-3 text-amber-400">{ech.partInteretXOF.toLocaleString("fr-FR")}</td>
                      <td className="py-2 px-3 text-emerald-400">{ech.partAmortissementCapitalXOF.toLocaleString("fr-FR")}</td>
                      <td className="py-2 px-3 font-bold text-slate-200">
                        {ech.capitalRestantDuFinXOF.toLocaleString("fr-FR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Contenu Onglet 2 : Écritures */}
        {ongletActif === "ECRITURES" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-blue-400" /> Écritures d&apos;Entrée à l&apos;Actif (Date de Mise en Service)
              </h3>
              <div className="divide-y divide-slate-800 text-xs">
                {bilan.ecrituresEntreeActif.map((ecr, i) => (
                  <div key={i} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-white bg-slate-950 px-2 py-0.5 rounded mr-2 border border-slate-800">
                        {ecr.compte}
                      </span>
                      <span className="text-slate-300">{ecr.libelle}</span>
                    </div>
                    <div className="font-mono text-right">
                      {ecr.debitXOF > 0 && (
                        <span className="text-emerald-400 font-semibold">
                          D: {ecr.debitXOF.toLocaleString("fr-FR")} XOF
                        </span>
                      )}
                      {ecr.creditXOF > 0 && (
                        <span className="text-blue-400 font-semibold">
                          C: {ecr.creditXOF.toLocaleString("fr-FR")} XOF
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" /> Écritures Annuelles &amp; Clôture Exercice N
              </h3>
              <div className="divide-y divide-slate-800 text-xs">
                {bilan.ecrituresAnnuellePremiereAnnee.map((ecr, i) => (
                  <div key={i} className="py-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-white bg-slate-950 px-2 py-0.5 rounded mr-2 border border-slate-800">
                        {ecr.compte}
                      </span>
                      <span className="text-slate-300">{ecr.libelle}</span>
                    </div>
                    <div className="font-mono text-right">
                      {ecr.debitXOF > 0 && (
                        <span className="text-emerald-400 font-semibold">
                          D: {ecr.debitXOF.toLocaleString("fr-FR")} XOF
                        </span>
                      )}
                      {ecr.creditXOF > 0 && (
                        <span className="text-blue-400 font-semibold">
                          C: {ecr.creditXOF.toLocaleString("fr-FR")} XOF
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Contenu Onglet 3 : Fiscalité */}
        {ongletActif === "FISCALITE" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-6">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Scale className="w-5 h-5 text-amber-400" /> Retraitements Extra-Comptables (Liasse Fiscale SYSCOHADA Tableau 7 &amp; 8)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Redevance Annuelle Réelle Déductible</div>
                <div className="text-xl font-bold text-white font-mono">
                  {bilan.analyseFiscalePremiereAnnee.redevancesComptabiliseesOuPayeesXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-slate-400">Total payé admis au CGI</div>
              </div>
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Charges Comptables Enregistrées</div>
                <div className="text-xl font-bold text-amber-400 font-mono">
                  {bilan.analyseFiscalePremiereAnnee.chargeComptableTotaleXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-slate-400">Amort. (6813) + Intérêts (672)</div>
              </div>
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-xs text-slate-400">Écart Temporaire Résultat Fiscal</div>
                <div className="text-xl font-bold text-emerald-400 font-mono">
                  {bilan.analyseFiscalePremiereAnnee.impactNetResultatFiscalXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-slate-400">Réintégration / Déduction nette</div>
              </div>
            </div>
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-2 text-slate-300">
              <div className="font-bold text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Règle Fiscale d&apos;Élimination du Double Emploi :
              </div>
              <p>
                L&apos;amortissement comptable de l&apos;actif inscrit en compte 24x ({bilan.dotationAnnuelleAmortissementXOF.toLocaleString("fr-FR")} XOF)
                doit obligatoirement faire l&apos;objet d&apos;une <strong>réintégration extra-comptable</strong> au Tableau 7 de la liasse,
                tandis que la quote-part en capital de la redevance est portée en <strong>déduction extra-comptable</strong> pour reconstituer
                l&apos;exacte déductibilité de la redevance contractuelle prévue par le Code Général des Impôts.
              </p>
            </div>
          </div>
        )}

        {/* Contenu Onglet 4 : CAC */}
        {ongletActif === "CAC" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" /> Points de Contrôle du Commissaire aux Comptes &amp; Annexe
            </h3>
            <div className="space-y-3">
              {bilan.recommandationsCAC.map((recom, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-3 text-xs text-slate-300"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{recom}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
