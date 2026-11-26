"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  ShieldCheck,
  TrendingDown,
  Info,
} from "lucide-react";
import {
  optimiserDeductionsTVA,
  type ContexteTVAEntreprise,
  type BilanOptimisationTVA,
  type DepenseTVAInput,
} from "@/lib/ohada/prorata-tva-optimiseur";

const CONTEXTE_INITIAL: ContexteTVAEntreprise = {
  pays: "Côte d'Ivoire",
  anneeFiscale: 2025,
  chiffreAffairesProrata: {
    caTaxableLocalXOF: 180_000_000,
    caExportationsTaxablesXOF: 45_000_000,
    caActivitesExonereesSansDroitXOF: 50_000_000,
    autresProduitsHorsChampXOF: 5_000_000,
  },
  depenses: [
    {
      id: "DEP-01",
      designation: "Achat matières et emballages chaîne industrielle",
      categorie: "MARCHANDISES_MATIERES",
      montantHTXOF: 40_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 7_200_000,
      secteurUtilisation: "ACTIVITE_TAXABLE",
      justificatifConforme: true,
    },
    {
      id: "DEP-02",
      designation: "Fournitures et équipements clinique médicale (exonérée)",
      categorie: "SERVICES_EXPLOITATION",
      montantHTXOF: 15_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 2_700_000,
      secteurUtilisation: "ACTIVITE_EXONEREE",
      justificatifConforme: true,
    },
    {
      id: "DEP-03",
      designation: "Maintenance informatique serveurs siège (services communs)",
      categorie: "SERVICES_EXPLOITATION",
      montantHTXOF: 10_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 1_800_000,
      secteurUtilisation: "USAGE_MIXTE",
      justificatifConforme: true,
    },
    {
      id: "DEP-04",
      designation: "Véhicule berline direction générale",
      categorie: "VEHICULE_TOURISME",
      montantHTXOF: 25_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 4_500_000,
      secteurUtilisation: "ACTIVITE_TAXABLE",
      justificatifConforme: true,
    },
    {
      id: "DEP-05",
      designation: "Carburant flotte commerciale et berline direction",
      categorie: "CARBURANT_VEHICULE_TOURISME",
      montantHTXOF: 3_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 540_000,
      secteurUtilisation: "ACTIVITE_TAXABLE",
      justificatifConforme: true,
    },
    {
      id: "DEP-06",
      designation: "Dîner de gala et hébergement partenaires d'affaires",
      categorie: "FRAIS_RECEPTION_RESTAURATION",
      montantHTXOF: 4_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 720_000,
      secteurUtilisation: "ACTIVITE_TAXABLE",
      justificatifConforme: true,
    },
    {
      id: "DEP-07",
      designation: "Honoraires conseil sans facture normalisée NIF",
      categorie: "SERVICES_EXPLOITATION",
      montantHTXOF: 6_000_000,
      tauxTVAPourcent: 18,
      tvaFactureeXOF: 1_080_000,
      secteurUtilisation: "USAGE_MIXTE",
      justificatifConforme: false,
    },
  ],
};

export default function ProrataTvaOptimiseurPage() {
  const [contexte, setContexte] = useState<ContexteTVAEntreprise>(CONTEXTE_INITIAL);
  const [bilan, setBilan] = useState<BilanOptimisationTVA>(() =>
    optimiserDeductionsTVA(CONTEXTE_INITIAL)
  );
  const [loading, setLoading] = useState(false);

  const recalculer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fiscalite/prorata-tva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contexte }),
      });
      if (res.ok) {
        const data = await res.json();
        setBilan(data);
      } else {
        setBilan(optimiserDeductionsTVA(contexte));
      }
    } catch {
      setBilan(optimiserDeductionsTVA(contexte));
    } finally {
      setLoading(false);
    }
  };

  const updateCA = (field: keyof typeof contexte.chiffreAffairesProrata, value: number) => {
    const updated = {
      ...contexte,
      chiffreAffairesProrata: {
        ...contexte.chiffreAffairesProrata,
        [field]: value,
      },
    };
    setContexte(updated);
    setBilan(optimiserDeductionsTVA(updated));
  };

  const toggleJustificatif = (index: number) => {
    const updatedDepenses = [...contexte.depenses];
    updatedDepenses[index].justificatifConforme = !updatedDepenses[index].justificatifConforme;
    const updated = { ...contexte, depenses: updatedDepenses };
    setContexte(updated);
    setBilan(optimiserDeductionsTVA(updated));
  };

  const updateSecteur = (
    index: number,
    secteur: "ACTIVITE_TAXABLE" | "ACTIVITE_EXONEREE" | "USAGE_MIXTE"
  ) => {
    const updatedDepenses = [...contexte.depenses];
    updatedDepenses[index].secteurUtilisation = secteur;
    const updated = { ...contexte, depenses: updatedDepenses };
    setContexte(updated);
    setBilan(optimiserDeductionsTVA(updated));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/fiscalite/declaration-fiscale"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour aux Déclarations Fiscales
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              OPTIMISATION FISCALE TVA
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Directive UEMOA N° 02/98/CM &amp; SYSCOHADA
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Optimiseur de Prorata TVA &amp; Prévention des Rejets de Déduction
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Calcul automatique du prorata général arrondi à l&apos;unité supérieure, affectation directe,
            détection des exclusions de plein droit (véhicules, carburants, réceptions) et écritures SYSCOHADA.
          </p>
        </div>
        <button
          onClick={recalculer}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
        >
          <Calculator className="w-4 h-4" />
          {loading ? "Calcul en cours..." : "Recalculer Bilan TVA"}
        </button>
      </div>

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Prorata de Déduction</span>
            <Calculator className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-3xl font-black text-emerald-400">
            {bilan.tauxProrataDeductionCalcule_pct} %
          </div>
          <div className="text-xs text-slate-400">
            Arrondi supérieur légal (Directive UEMOA)
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>TVA Facturée par Fournisseurs</span>
            <FileSpreadsheet className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {bilan.totalTVAFactureeAchatsXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Volume brut de TVA sur achats</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>TVA Déductible Retenue</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">
            {bilan.totalTVADeductibleXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-emerald-400/80">Compte SYSCOHADA 4452</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>TVA Non Déductible (Rejet)</span>
            <TrendingDown className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">
            {bilan.totalTVARejeteeXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-rose-400/80">Compte SYSCOHADA 6415</div>
        </div>
      </div>

      {/* Chiffre d'Affaires & Calculateur Prorata */}
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Info className="w-5 h-5 text-emerald-400" /> Structure du Chiffre d&apos;Affaires pour le Prorata
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              CA Taxable Local (XOF)
            </label>
            <input
              type="number"
              value={contexte.chiffreAffairesProrata.caTaxableLocalXOF}
              onChange={(e) => updateCA("caTaxableLocalXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Exportations (Droit à déduction)
            </label>
            <input
              type="number"
              value={contexte.chiffreAffairesProrata.caExportationsTaxablesXOF}
              onChange={(e) => updateCA("caExportationsTaxablesXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Activités Exonérées sans Droit
            </label>
            <input
              type="number"
              value={contexte.chiffreAffairesProrata.caActivitesExonereesSansDroitXOF}
              onChange={(e) => updateCA("caActivitesExonereesSansDroitXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Autres Produits Hors Champ
            </label>
            <input
              type="number"
              value={contexte.chiffreAffairesProrata.autresProduitsHorsChampXOF}
              onChange={(e) => updateCA("autresProduitsHorsChampXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Audit détaillé des Dépenses & Affectations */}
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center justify-between">
          <span>Audit des Lignes de Dépenses &amp; Déductibilité TVA</span>
          <span className="text-xs font-normal text-slate-400">
            {contexte.depenses.length} opérations auditées
          </span>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-950 text-xs text-slate-400 uppercase border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Désignation &amp; Catégorie</th>
                <th className="py-3 px-4">Montant HT</th>
                <th className="py-3 px-4">TVA Facturée</th>
                <th className="py-3 px-4">Affectation / Règle</th>
                <th className="py-3 px-4">Facture Conforme</th>
                <th className="py-3 px-4">TVA Déductible</th>
                <th className="py-3 px-4">Motif / Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {bilan.lignes.map((l, idx) => (
                <tr key={l.depense.id} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-white">{l.depense.designation}</div>
                    <div className="text-xs text-slate-400">{l.depense.categorie}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">
                    {l.depense.montantHTXOF.toLocaleString("fr-FR")} XOF
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-blue-300">
                    {l.depense.tvaFactureeXOF.toLocaleString("fr-FR")} XOF
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={l.depense.secteurUtilisation}
                      onChange={(e) =>
                        updateSecteur(
                          idx,
                          e.target.value as "ACTIVITE_TAXABLE" | "ACTIVITE_EXONEREE" | "USAGE_MIXTE"
                        )
                      }
                      className="bg-slate-950 border border-slate-700 text-xs rounded px-2 py-1 text-slate-300 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="ACTIVITE_TAXABLE">Taxable (100%)</option>
                      <option value="ACTIVITE_EXONEREE">Exonérée (0%)</option>
                      <option value="USAGE_MIXTE">Mixte (Prorata {bilan.tauxProrataDeductionCalcule_pct}%)</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      onClick={() => toggleJustificatif(idx)}
                      className={`px-2 py-1 text-xs rounded font-medium border ${
                        l.depense.justificatifConforme
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-rose-500/10 text-rose-400 border-rose-500/30"
                      }`}
                    >
                      {l.depense.justificatifConforme ? "Conforme (NIF OK)" : "Non probante"}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold">
                    <span className={l.tvaDeductibleRetenueXOF > 0 ? "text-emerald-400" : "text-slate-500"}>
                      {l.tvaDeductibleRetenueXOF.toLocaleString("fr-FR")} XOF
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {l.motifRejetOuExclusion ? (
                      <span className="text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        {l.motifRejetOuExclusion}
                      </span>
                    ) : (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                        Déductibilité intégrale validée
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Écritures SYSCOHADA & Alertes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-blue-400" /> Écritures OD de Régularisation SYSCOHADA
          </h2>
          <div className="divide-y divide-slate-800 text-xs">
            {bilan.odRegularisationSYSCOHADA.map((od, i) => (
              <div key={i} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-mono font-bold text-white bg-slate-950 px-2 py-0.5 rounded mr-2 border border-slate-800">
                    {od.compte}
                  </span>
                  <span className="text-slate-300">{od.libelle}</span>
                </div>
                <div className="font-mono text-right">
                  {od.debitXOF > 0 && (
                    <span className="text-emerald-400 font-semibold">
                      D: {od.debitXOF.toLocaleString("fr-FR")} XOF
                    </span>
                  )}
                  {od.creditXOF > 0 && (
                    <span className="text-blue-400 font-semibold">
                      C: {od.creditXOF.toLocaleString("fr-FR")} XOF
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" /> Alertes Fiscales &amp; Prévention du Contrôle
          </h2>
          <div className="space-y-3">
            {bilan.alertesControleFiscal.map((alerte, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400 mt-0.5" />
                <span>{alerte}</span>
              </div>
            ))}
            {bilan.recommandationsOptimisation.map((recom, i) => (
              <div
                key={i}
                className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400 mt-0.5" />
                <span>{recom}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
