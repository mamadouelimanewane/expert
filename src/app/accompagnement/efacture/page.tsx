"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, FileCheck2, QrCode, XCircle, AlertTriangle } from "lucide-react";
import {
  vérifierConformitéFacture,
  type DonnéesFacture,
  type RésultatConformitéEfacture,
  type SystèmeFiscalEfacture,
} from "@/lib/ohada/efacture-uemoa";

const SYSTEMES: { value: SystèmeFiscalEfacture; label: string }[] = [
  { value: "FNE_CI", label: "Côte d'Ivoire — FNE (Facture Normalisée Électronique)" },
  { value: "MECeF_BENIN", label: "Bénin — MECeF / e-MECeF DGI" },
  { value: "MECeF_NIGER", label: "Niger — MECeF DGI" },
  { value: "SFE_SENEGAL", label: "Sénégal — SFE / DGID" },
  { value: "ETAX_CAMEROUN", label: "Cameroun — e-Tax / DGI" },
];

const INITIAL_FACTURE: DonnéesFacture = {
  système: "FNE_CI",
  numéroFacture: "FNE-2026-00148",
  dateFacture: "2026-11-26",
  vendeurNIF: "2045891201",
  acheteurNIF: "1988452103",
  montantHTXOF: 2_500_000,
  tauxTVAPourcent: 18,
  montantTVAXOF: 450_000,
  montantTTCXOF: 2_950_000,
  nimMarchand: "NIM-CI-88412",
  codeQR: "https://fne.dgi.gouv.ci/verify/FNE-2026-00148",
};

export default function EfactureUemoaPage() {
  const [form, setForm] = useState<DonnéesFacture>(INITIAL_FACTURE);
  const [resultat, setResultat] = useState<RésultatConformitéEfacture>(() =>
    vérifierConformitéFacture(INITIAL_FACTURE)
  );
  const [loading, setLoading] = useState(false);

  const recalculerTVA = (ht: number, taux: number) => {
    const tva = Math.round((ht * taux) / 100);
    return { tva, ttc: ht + tva };
  };

  const verifier = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/efacture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("API indisponible");
      setResultat((await res.json()) as RésultatConformitéEfacture);
    } catch {
      setResultat(vérifierConformitéFacture(form));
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
            href="/accompagnement"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour au Pôle Accompagnement
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              FACTURATION ÉLECTRONIQUE NORMALISÉE
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            e-Facture UEMOA : FNE / MECeF / SFE
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Contrôle des mentions fiscales obligatoires, cohérence TVA, NIM/QR Code et génération des écritures SYSCOHADA
          </p>
        </div>
        <button
          type="button"
          onClick={verifier}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {loading ? "Vérification..." : "Vérifier la conformité"}
        </button>
      </div>

      {/* Formulaire */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs text-slate-400 mb-1">Système fiscal national</label>
          <select
            value={form.système}
            onChange={(e) => setForm({ ...form, système: e.target.value as SystèmeFiscalEfacture })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          >
            {SYSTEMES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Numéro de facture</label>
          <input
            type="text"
            value={form.numéroFacture}
            onChange={(e) => setForm({ ...form, numéroFacture: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Date facture</label>
          <input
            type="date"
            value={form.dateFacture}
            onChange={(e) => setForm({ ...form, dateFacture: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">NIF / NCC Vendeur</label>
          <input
            type="text"
            value={form.vendeurNIF}
            onChange={(e) => setForm({ ...form, vendeurNIF: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">NIF Acheteur (B2B)</label>
          <input
            type="text"
            value={form.acheteurNIF ?? ""}
            onChange={(e) => setForm({ ...form, acheteurNIF: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Montant HT (XOF)</label>
          <input
            type="number"
            value={form.montantHTXOF}
            onChange={(e) => {
              const ht = Number(e.target.value) || 0;
              const { tva, ttc } = recalculerTVA(ht, form.tauxTVAPourcent);
              setForm({ ...form, montantHTXOF: ht, montantTVAXOF: tva, montantTTCXOF: ttc });
            }}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Taux TVA (%)</label>
          <select
            value={form.tauxTVAPourcent}
            onChange={(e) => {
              const taux = Number(e.target.value);
              const { tva, ttc } = recalculerTVA(form.montantHTXOF, taux);
              setForm({ ...form, tauxTVAPourcent: taux, montantTVAXOF: tva, montantTTCXOF: ttc });
            }}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          >
            <option value={18}>18 % (Taux normal UEMOA)</option>
            <option value={10}>10 % (Taux réduit hôtellerie/tourisme)</option>
            <option value={0}>0 % (Exonéré / Export)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">NIM / Identifiant Machine DGI</label>
          <input
            type="text"
            value={form.nimMarchand ?? ""}
            onChange={(e) => setForm({ ...form, nimMarchand: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
          />
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Score de conformité</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {resultat.scoreConformité} %
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Statut DGI</div>
          <div className="mt-1">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                resultat.conforme
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
              }`}
            >
              {resultat.conforme ? "CONFORME" : "NON CONFORME"}
            </span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Montant TTC</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">
            {resultat.facture.montantTTCXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Mentions validées</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
            {resultat.mentionsObligatoires.filter((m) => m.présente).length} /{" "}
            {resultat.mentionsObligatoires.length}
          </div>
        </div>
      </div>

      {/* Erreurs & Avertissements */}
      {(resultat.erreurs.length > 0 || resultat.avertissements.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
            <h3 className="text-xs font-bold uppercase text-rose-400 flex items-center gap-2">
              <XCircle className="w-4 h-4" /> Erreurs bloquantes
            </h3>
            {resultat.erreurs.length === 0 ? (
              <p className="text-xs text-emerald-400">Aucune erreur bloquante.</p>
            ) : (
              resultat.erreurs.map((e, i) => (
                <div key={i} className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded p-2.5">
                  {e}
                </div>
              ))
            )}
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
            <h3 className="text-xs font-bold uppercase text-amber-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> Avertissements
            </h3>
            {resultat.avertissements.length === 0 ? (
              <p className="text-xs text-slate-400">Aucun avertissement.</p>
            ) : (
              resultat.avertissements.map((a, i) => (
                <div key={i} className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded p-2.5">
                  {a}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Mentions + Écritures SYSCOHADA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center gap-2">
            <QrCode className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Mentions obligatoires</h3>
          </div>
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-slate-800">
              {resultat.mentionsObligatoires.map((m, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 text-slate-200">{m.mention}</td>
                  <td className="px-4 py-2.5 text-right">
                    {m.présente ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> OK
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                        <XCircle className="w-3.5 h-3.5" /> Manquante
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Écritures SYSCOHADA générées</h3>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-2.5">Compte</th>
                <th className="px-4 py-2.5">Libellé</th>
                <th className="px-4 py-2.5 text-right">Débit</th>
                <th className="px-4 py-2.5 text-right">Crédit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono">
              {resultat.écrituressComptablesSYSCOHADA.map((ec, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 text-emerald-400 font-bold">{ec.compte}</td>
                  <td className="px-4 py-2.5 font-sans text-slate-200">{ec.libellé}</td>
                  <td className="px-4 py-2.5 text-right text-white">
                    {ec.débitXOF > 0 ? ec.débitXOF.toLocaleString("fr-FR") : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right text-white">
                    {ec.créditXOF > 0 ? ec.créditXOF.toLocaleString("fr-FR") : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
