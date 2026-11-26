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
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Plus,
} from "lucide-react";
import {
  auditerEtTraiterCutOff,
  type ContexteCutOffInput,
  type BilanAuditCutOff,
  type TypeRegularisationCutOff,
} from "@/lib/ohada/audit-cut-off";

const CONTEXTE_DEMO: ContexteCutOffInput = {
  exerciceCloture: 2024,
  dateClotureExercice: "2024-12-31",
  lignes: [
    {
      id: "PIECE-01",
      typeOperation: "FNP",
      tiersNom: "FOURNISSEUR EMBALLAGES CI",
      designation: "Réception de 50 000 cartons d'emballage du 28/12",
      compteChargeOuProduit: "6022",
      montantTotalHTXOF: 12_500_000,
      tauxTVAPct: 18,
      dateLivraisonOuPrestation: "2024-12-28",
    },
    {
      id: "PIECE-02",
      typeOperation: "CCA",
      tiersNom: "ASSURANCES DU GOLFE",
      designation: "Police d'assurance incendie & multirisque industrielle",
      compteChargeOuProduit: "625",
      montantTotalHTXOF: 9_000_000,
      tauxTVAPct: 0,
      dateLivraisonOuPrestation: "2024-10-01",
      periodeCouvertureDebut: "2024-10-01",
      periodeCouvertureFin: "2025-09-30",
    },
    {
      id: "PIECE-03",
      typeOperation: "FAE",
      tiersNom: "CENTRE COMMERCIAL DAKAR",
      designation: "Livraison produits transformés expédiés le 29/12",
      compteChargeOuProduit: "7011",
      montantTotalHTXOF: 18_000_000,
      tauxTVAPct: 18,
      dateLivraisonOuPrestation: "2024-12-29",
    },
    {
      id: "PIECE-04",
      typeOperation: "PCA",
      tiersNom: "DISTRIBUTEUR RÉGIONAL ABIDJAN",
      designation: "Abonnement annuel support & distribution exclusive",
      compteChargeOuProduit: "706",
      montantTotalHTXOF: 6_000_000,
      tauxTVAPct: 0,
      dateLivraisonOuPrestation: "2024-11-01",
      periodeCouvertureDebut: "2024-11-01",
      periodeCouvertureFin: "2025-10-31",
    },
    {
      id: "PIECE-05",
      typeOperation: "FNP",
      tiersNom: "SOCIÉTÉ D'ÉNERGIE & EAU",
      designation: "Consommation électrique usine de décembre (estimée)",
      compteChargeOuProduit: "6051",
      montantTotalHTXOF: 4_800_000,
      tauxTVAPct: 18,
      dateLivraisonOuPrestation: "2024-12-31",
    },
  ],
};

export default function CutOffAuditPage() {
  const [contexte, setContexte] = useState<ContexteCutOffInput>(CONTEXTE_DEMO);
  const [bilan, setBilan] = useState<BilanAuditCutOff>(() =>
    auditerEtTraiterCutOff(CONTEXTE_DEMO)
  );
  const [ongletActif, setOngletActif] = useState<"MATRICE" | "INVENTAIRE" | "EXTOURNE" | "CAC">("MATRICE");
  const [loading, setLoading] = useState(false);

  const recalculer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/comptabilite/cut-off", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contexte }),
      });
      if (res.ok) {
        const data = await res.json();
        setBilan(data);
      } else {
        setBilan(auditerEtTraiterCutOff(contexte));
      }
    } catch {
      setBilan(auditerEtTraiterCutOff(contexte));
    } finally {
      setLoading(false);
    }
  };

  const updateTypePiece = (idx: number, type: TypeRegularisationCutOff) => {
    const lignes = [...contexte.lignes];
    lignes[idx].typeOperation = type;
    const maj = { ...contexte, lignes };
    setContexte(maj);
    setBilan(auditerEtTraiterCutOff(maj));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/comptabilite/cloture-annuelle"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la Clôture Annuelle
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              AUDCIF ART. 24 • SÉPARATION DES EXERCICES
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Cut-Off Automatique &amp; Extournes N+1
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Auditeur Automatisé du Cut-Off &amp; Régularisations de Clôture
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Rattachement strict des charges et produits à l&apos;exercice : Factures Non Parvenues (408),
            Charges Constatées d&apos;Avance (476), Factures À Établir (418), Produits Constatés d&apos;Avance (477) et génération de l&apos;OD d&apos;extourne au 01/01/N+1.
          </p>
        </div>
        <button
          onClick={recalculer}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
        >
          <RefreshCw className="w-4 h-4" />
          {loading ? "Audit en cours..." : "Recalculer Cut-Off"}
        </button>
      </div>

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            FNP (Compte 408)
          </div>
          <div className="text-xl font-bold text-rose-400 font-mono">
            {bilan.totalFNP_HTXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-[11px] text-slate-400">Charges à payer rattachées à N</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            CCA (Compte 476)
          </div>
          <div className="text-xl font-bold text-blue-400 font-mono">
            {bilan.totalCCA_HTXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-[11px] text-slate-400">Charges différées sur N+1</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            FAE (Compte 418)
          </div>
          <div className="text-xl font-bold text-emerald-400 font-mono">
            {bilan.totalFAE_HTXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-[11px] text-slate-400">Produits à recevoir acquis en N</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            PCA (Compte 477)
          </div>
          <div className="text-xl font-bold text-amber-400 font-mono">
            {bilan.totalPCA_HTXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-[11px] text-slate-400">Produits différés sur N+1</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Impact Net Résultat N
          </div>
          <div className={`text-xl font-bold font-mono ${bilan.impactNetResultatExerciceNXOF >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
            {bilan.impactNetResultatExerciceNXOF >= 0 ? "+" : ""}
            {bilan.impactNetResultatExerciceNXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-[11px] text-slate-400">(FAE + CCA) - (FNP + PCA)</div>
        </div>
      </div>

      {/* Onglets de Restitution */}
      <div className="space-y-4">
        <div className="flex border-b border-slate-800 gap-6 text-sm font-semibold">
          <button
            onClick={() => setOngletActif("MATRICE")}
            className={`pb-3 transition ${
              ongletActif === "MATRICE"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Matrice des Opérations Auditées ({bilan.lignesTraitees.length})
          </button>
          <button
            onClick={() => setOngletActif("INVENTAIRE")}
            className={`pb-3 transition ${
              ongletActif === "INVENTAIRE"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Journal d&apos;Inventaire au 31 Décembre ({bilan.ecrituresInventaire31Decembre.length} lignes)
          </button>
          <button
            onClick={() => setOngletActif("EXTOURNE")}
            className={`pb-3 transition ${
              ongletActif === "EXTOURNE"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Extourne Automatique au 1er Janvier N+1 (Inversion)
          </button>
          <button
            onClick={() => setOngletActif("CAC")}
            className={`pb-3 transition ${
              ongletActif === "CAC"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Diligences CAC &amp; Règles Fiscales
          </button>
        </div>

        {/* Onglet 1 : Matrice */}
        {ongletActif === "MATRICE" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base">
              Rapprochement des Bons de Réception / Expédition &amp; Dates de Prestation
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800 font-mono">
                  <tr>
                    <th className="py-2.5 px-3">Tiers &amp; Désignation</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Date Réception / Facture</th>
                    <th className="py-2.5 px-3">Montant Total</th>
                    <th className="py-2.5 px-3 text-emerald-400">Rattaché N</th>
                    <th className="py-2.5 px-3 text-amber-400">Report N+1</th>
                    <th className="py-2.5 px-3">Justification Cut-Off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {bilan.lignesTraitees.map((item, idx) => (
                    <tr key={item.piece.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{item.piece.tiersNom}</div>
                        <div className="text-[11px] text-slate-400">{item.piece.designation}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={item.piece.typeOperation}
                          onChange={(e) =>
                            updateTypePiece(idx, e.target.value as TypeRegularisationCutOff)
                          }
                          className="bg-slate-950 border border-slate-700 text-xs rounded px-2 py-1 text-white font-mono"
                        >
                          <option value="FNP">FNP (4081)</option>
                          <option value="CCA">CCA (476)</option>
                          <option value="FAE">FAE (4181)</option>
                          <option value="PCA">PCA (477)</option>
                        </select>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        {item.piece.dateLivraisonOuPrestation}
                        {item.piece.periodeCouvertureFin && (
                          <div className="text-slate-500">
                            → {item.piece.periodeCouvertureFin}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {item.piece.montantTotalHTXOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-emerald-400">
                        {item.montantRattacheExerciceNXOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-amber-400">
                        {item.montantAReporterExerciceNPlus1XOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-400 max-w-xs">
                        {item.justificationCutOff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Onglet 2 : Écritures 31 Décembre */}
        {ongletActif === "INVENTAIRE" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              Journal des Opérations Diverses d&apos;Inventaire au 31 Décembre {bilan.exerciceCloture}
            </h3>
            <div className="divide-y divide-slate-800 text-xs">
              {bilan.ecrituresInventaire31Decembre.map((ecr, i) => (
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
        )}

        {/* Onglet 3 : Extourne 1er Janvier */}
        {ongletActif === "EXTOURNE" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-blue-400" />
              Journal des Extournes Automatiques au 1er Janvier {bilan.exerciceCloture + 1}
            </h3>
            <p className="text-xs text-slate-400">
              Inversion comptable exacte des débits et crédits de clôture pour neutraliser les comptes de régularisation et accueillir les factures définitives en N+1 sans double emploi.
            </p>
            <div className="divide-y divide-slate-800 text-xs">
              {bilan.ecrituresExtourne1erJanvier.map((ecr, i) => (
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
        )}

        {/* Onglet 4 : CAC & Fiscalité */}
        {ongletActif === "CAC" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Diligences d&apos;Audit du Commissaire aux Comptes (ISA 500 / ISA 240)
            </h3>
            <div className="space-y-3">
              {bilan.pointsControleCAC.map((pt, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-3 text-xs text-slate-300"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
