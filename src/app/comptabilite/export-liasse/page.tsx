"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileDown, FileSpreadsheet, Printer, XCircle } from "lucide-react";
import * as XLSX from "xlsx";
import {
  générerLiasseSYSCOHADA,
  type DonnéesLiasse,
  type FormatExport,
  type RésultatExportLiasse,
} from "@/lib/ohada/export-liasse-syscohada";

const INITIAL_LIASSE: DonnéesLiasse = {
  raisonSociale: "TERANGA INDUSTRIES SA",
  nif: "0045128910",
  exercice: 2025,
  pays: "Sénégal",
  bilan: {
    actifImmobiliséNetXOF: 45_000_000,
    actifCirculantNetXOF: 30_000_000,
    trésorerieActifXOF: 15_000_000,
    totalActifXOF: 90_000_000,
    capitauxPropresXOF: 50_000_000,
    dettesMTLTXOF: 20_000_000,
    passifsCirculantsXOF: 18_000_000,
    trésoreriePassifXOF: 2_000_000,
    totalPassifXOF: 90_000_000,
  },
  compteDeRésultat: {
    chiffreAffairesXOF: 120_000_000,
    autresProduitsBrutXOF: 2_000_000,
    achatsConsoXOF: 60_000_000,
    autresChargesXOF: 12_000_000,
    chargesPersonnelXOF: 22_000_000,
    dotationsAmortissementsXOF: 6_000_000,
    résultatExploitationXOF: 22_000_000,
    chargesFinancièresXOF: 2_000_000,
    résultatFinancierXOF: -2_000_000,
    résultatAvantISXOF: 20_000_000,
    isXOF: 6_000_000,
    résultatNetXOF: 14_000_000,
  },
};

export default function ExportLiassePage() {
  const [données, setDonnées] = useState<DonnéesLiasse>(INITIAL_LIASSE);
  const [format, setFormat] = useState<FormatExport>("EXCEL_DGI");
  const [resultat, setResultat] = useState<RésultatExportLiasse>(() =>
    générerLiasseSYSCOHADA(INITIAL_LIASSE, "EXCEL_DGI")
  );
  const [loading, setLoading] = useState(false);

  const generer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/comptabilite/export-liasse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ données, format }),
      });
      if (!res.ok) throw new Error("API indisponible");
      setResultat((await res.json()) as RésultatExportLiasse);
    } catch {
      setResultat(générerLiasseSYSCOHADA(données, format));
    } finally {
      setLoading(false);
    }
  };

  const telechargerExcel = () => {
    const wb = XLSX.utils.book_new();
    const wsIdent = XLSX.utils.json_to_sheet([
      {
        "Raison Sociale": données.raisonSociale,
        "NIF / NINEA": données.nif,
        Exercice: données.exercice,
        Pays: données.pays,
        "Score Conformité (%)": resultat.scoreConformitéLiasse,
      },
    ]);
    const wsBilan = XLSX.utils.json_to_sheet(
      resultat.bilanceNormalisé.map((r) => ({
        Référence: r.référence,
        Poste: r.libellé,
        "Net N (XOF)": r.netNXOF,
        "Net N-1 (XOF)": r.netNMoins1XOF,
      }))
    );
    const wsCdr = XLSX.utils.json_to_sheet(
      resultat.cdrNormalisé.map((r) => ({
        Référence: r.référence,
        Poste: r.libellé,
        "Net N (XOF)": r.netNXOF,
        "Net N-1 (XOF)": r.netNMoins1XOF,
      }))
    );
    const wsRatios = XLSX.utils.json_to_sheet(
      resultat.ratiosClésDérivés.map((r) => ({
        Ratio: r.libellé,
        Valeur: r.valeur,
        Norme: r.norme,
      }))
    );
    XLSX.utils.book_append_sheet(wb, wsIdent, "Identification");
    XLSX.utils.book_append_sheet(wb, wsBilan, "Bilan SYSCOHADA");
    XLSX.utils.book_append_sheet(wb, wsCdr, "Compte de Résultat");
    XLSX.utils.book_append_sheet(wb, wsRatios, "Ratios Clés");
    XLSX.writeFile(wb, `liasse-syscohada-${données.exercice}.xlsx`);
  };

  const telechargerJson = () => {
    const blob = new Blob([JSON.stringify(resultat, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `liasse-syscohada-${données.exercice}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
              LIASSE FISCALE SYSCOHADA RÉVISÉ
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Export Liasse Fiscale &amp; Télédéclaration DGI
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Normalisation du Bilan, Compte de Résultat, contrôles de cohérence et export structuré
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={generer}
            disabled={loading}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {loading ? "Génération..." : "Valider & Générer"}
          </button>
          <button
            type="button"
            onClick={telechargerExcel}
            className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={telechargerJson}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <FileDown className="w-4 h-4" /> Export JSON/API
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Imprimer PDF
          </button>
        </div>
      </div>

      {/* Identification */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2">
          <label className="block text-xs text-slate-400 mb-1">Raison sociale</label>
          <input
            type="text"
            value={données.raisonSociale}
            onChange={(e) => setDonnées({ ...données, raisonSociale: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">NIF / NINEA</label>
          <input
            type="text"
            value={données.nif}
            onChange={(e) => setDonnées({ ...données, nif: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Exercice</label>
          <input
            type="number"
            value={données.exercice}
            onChange={(e) => setDonnées({ ...données, exercice: Number(e.target.value) || 2025 })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Format cible</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as FormatExport)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          >
            <option value="EXCEL_DGI">Excel / DGI</option>
            <option value="PDF_STANDARD">PDF Standard</option>
            <option value="JSON_API">JSON Télédéclaration</option>
          </select>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Conformité Liasse</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {resultat.scoreConformitéLiasse} %
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Total Actif / Passif</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">
            {resultat.données.bilan.totalActifXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Chiffre d&apos;Affaires</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
            {resultat.données.compteDeRésultat.chiffreAffairesXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Résultat Net</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {resultat.données.compteDeRésultat.résultatNetXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
      </div>

      {/* Validation & Ratios */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white">Contrôles de cohérence SYSCOHADA</h3>
          </div>
          <div className="divide-y divide-slate-800">
            {resultat.validationCohérence.map((v, i) => (
              <div key={i} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">{v.règle}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{v.détail}</div>
                </div>
                {v.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white">Ratios financiers clés</h3>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-2.5">Ratio</th>
                <th className="px-4 py-2.5 text-right">Valeur</th>
                <th className="px-4 py-2.5 text-right">Norme</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {resultat.ratiosClésDérivés.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 text-slate-200">{r.libellé}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-400">
                    {r.valeur}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-400">{r.norme}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bilan normalisé */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white">Bilan SYSCOHADA Normalisé</h3>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-950/60 text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-2.5">Réf.</th>
              <th className="px-4 py-2.5">Poste</th>
              <th className="px-4 py-2.5 text-right">Net N (XOF)</th>
              <th className="px-4 py-2.5 text-right">Net N-1 (XOF)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 font-mono">
            {resultat.bilanceNormalisé.map((row) => (
              <tr key={row.référence}>
                <td className="px-4 py-2.5 text-cyan-400 font-bold">{row.référence}</td>
                <td className="px-4 py-2.5 font-sans text-slate-200">{row.libellé}</td>
                <td className="px-4 py-2.5 text-right text-white">
                  {row.netNXOF.toLocaleString("fr-FR")}
                </td>
                <td className="px-4 py-2.5 text-right text-slate-400">
                  {row.netNMoins1XOF.toLocaleString("fr-FR")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
