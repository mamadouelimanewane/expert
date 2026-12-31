"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calculator, Users } from "lucide-react";
import {
  calculerBulletinPaie,
  calculerLivreDePaieBatch,
  type BulletinPaie,
  type EmployeBatchInput,
  type InputBulletinPaie,
  type LivreDePaieBatch,
  type PaysMembre,
} from "@/lib/ohada/paie-multipayes";

const PAYS_OHADA: { value: PaysMembre; label: string }[] = [
  { value: "SENEGAL", label: "Sénégal (IPRES / CSS / IR)" },
  { value: "COTE_IVOIRE", label: "Côte d'Ivoire (CNPS / FDFP / ITS)" },
  { value: "BURKINA_FASO", label: "Burkina Faso (CNSS / IUT)" },
  { value: "CAMEROUN", label: "Cameroun (CNPS / IRPP)" },
  { value: "TOGO", label: "Togo (CNSS / IMF)" },
  { value: "MALI", label: "Mali (INPS / ITS)" },
];

const INITIAL_PAIE: InputBulletinPaie = {
  pays: "SENEGAL",
  salaireBrutXOF: 450_000,
  nombreEnfantsACharge: 2,
  statutMatrimonial: "MARIE",
  anciennetéAnnées: 4,
  primesMontantXOF: 50_000,
  heuresSupplémentaires: 4,
  tauxHoraire: 2_500,
};

export default function PaieMultipayesPage() {
  const [form, setForm] = useState<InputBulletinPaie>(INITIAL_PAIE);
  const [bulletin, setBulletin] = useState<BulletinPaie>(() =>
    calculerBulletinPaie(INITIAL_PAIE)
  );
  const [loading, setLoading] = useState(false);
  const [vueActive, setVueActive] = useState<"BULLETIN" | "BATCH">("BULLETIN");

  const DEMO_BATCH: EmployeBatchInput[] = [
    { matricule: "EMP-001", nomComplet: "Mamadou Sow (DG)", input: { ...form, salaireBrutXOF: 1_200_000, primesMontantXOF: 150_000 } },
    { matricule: "EMP-002", nomComplet: "Aminata Diallo (Comptable)", input: { ...form, salaireBrutXOF: 550_000, primesMontantXOF: 50_000 } },
    { matricule: "EMP-003", nomComplet: "Ousmane Ndiaye (Opérateur)", input: { ...form, salaireBrutXOF: 250_000, primesMontantXOF: 20_000 } },
  ];

  const [batchData, setBatchData] = useState<LivreDePaieBatch>(() =>
    calculerLivreDePaieBatch(DEMO_BATCH)
  );

  const calculer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/paie-multipayes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error("API indisponible");
      setBulletin((await res.json()) as BulletinPaie);
    } catch {
      setBulletin(calculerBulletinPaie(form));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      <BandeauExemple texte="Les salariés et pays affichés sont inventés." lien={{ href: "/payroll", libelle: "Paie réelle des dossiers" }} />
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
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
              PAIE &amp; DÉCLARATIONS SOCIALES OHADA
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Moteur de Paie Multi-Pays OHADA &amp; OD Comptables
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Calcul des cotisations salariales/patronales, impôt sur salaire et génération automatique de l&apos;OD de paie SYSCOHADA
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-1 flex">
            <button
              type="button"
              onClick={() => setVueActive("BULLETIN")}
              className={`px-3 py-1.5 rounded text-xs font-semibold ${
                vueActive === "BULLETIN"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Bulletin individuel
            </button>
            <button
              type="button"
              onClick={() => setVueActive("BATCH")}
              className={`px-3 py-1.5 rounded text-xs font-semibold ${
                vueActive === "BATCH"
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Livre de paie (Batch)
            </button>
          </div>
          {vueActive === "BULLETIN" && (
            <button
              type="button"
              onClick={calculer}
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
            >
              {loading ? "Calcul..." : "Calculer le bulletin"}
            </button>
          )}
        </div>
      </div>

      {vueActive === "BULLETIN" ? (
        <>
          {/* Formulaire */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-slate-400 mb-1">Pays OHADA</label>
              <select
                value={form.pays}
                onChange={(e) => setForm({ ...form, pays: e.target.value as PaysMembre })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              >
                {PAYS_OHADA.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Salaire de base brut (XOF)</label>
              <input
                type="number"
                value={form.salaireBrutXOF}
                onChange={(e) => setForm({ ...form, salaireBrutXOF: Number(e.target.value) || 0 })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Primes &amp; indemnités (XOF)</label>
              <input
                type="number"
                value={form.primesMontantXOF}
                onChange={(e) => setForm({ ...form, primesMontantXOF: Number(e.target.value) || 0 })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Statut matrimonial</label>
              <select
                value={form.statutMatrimonial}
                onChange={(e) =>
                  setForm({
                    ...form,
                    statutMatrimonial: e.target.value as InputBulletinPaie["statutMatrimonial"],
                  })
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white"
              >
                <option value="CELIBATAIRE">Célibataire</option>
                <option value="MARIE">Marié(e)</option>
                <option value="VEUF">Veuf / Veuve</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Enfants à charge</label>
              <input
                type="number"
                min={0}
                value={form.nombreEnfantsACharge}
                onChange={(e) =>
                  setForm({ ...form, nombreEnfantsACharge: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Heures supplémentaires</label>
              <input
                type="number"
                min={0}
                value={form.heuresSupplémentaires}
                onChange={(e) =>
                  setForm({ ...form, heuresSupplémentaires: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Taux horaire (XOF)</label>
              <input
                type="number"
                min={0}
                value={form.tauxHoraire}
                onChange={(e) => setForm({ ...form, tauxHoraire: Number(e.target.value) || 0 })}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white"
              />
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Salaire Net à Payer</div>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                {bulletin.salaireNetXOF.toLocaleString("fr-FR")} XOF
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Coût Patronal Total</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {bulletin.coûtPatronalTotalXOF.toLocaleString("fr-FR")} XOF
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Impôt sur le Revenu (IR / ITS)</div>
              <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
                {bulletin.impôtRevenu.toLocaleString("fr-FR")} XOF
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Charges Patronales</div>
              <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
                {bulletin.cotisationsPatronalesTotal.toLocaleString("fr-FR")} XOF
              </div>
            </div>
          </div>

          {/* Détails Cotisations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Cotisations salariales</h3>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/60 text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Organisme / Branche</th>
                    <th className="px-4 py-2.5 text-right">Taux</th>
                    <th className="px-4 py-2.5 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {bulletin.détailCotisationsSalariales.map((c, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5 text-slate-200">{c.libellé}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-400">{c.taux}%</td>
                      <td className="px-4 py-2.5 text-right font-mono text-white">
                        {c.montant.toLocaleString("fr-FR")} XOF
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-800 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">Cotisations patronales</h3>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/60 text-slate-400 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Organisme / Branche</th>
                    <th className="px-4 py-2.5 text-right">Taux</th>
                    <th className="px-4 py-2.5 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {bulletin.détailCotisationsPatronales.map((c, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5 text-slate-200">{c.libellé}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-400">{c.taux}%</td>
                      <td className="px-4 py-2.5 text-right font-mono text-white">
                        {c.montant.toLocaleString("fr-FR")} XOF
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* OD de Paie SYSCOHADA */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">OD de Paie SYSCOHADA (Déversement comptable)</h3>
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
                {bulletin.odPaie.map((od, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2.5 text-emerald-400 font-bold">{od.compte}</td>
                    <td className="px-4 py-2.5 font-sans text-slate-200">{od.libellé}</td>
                    <td className="px-4 py-2.5 text-right text-white">
                      {od.débitXOF > 0 ? od.débitXOF.toLocaleString("fr-FR") : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-white">
                      {od.créditXOF > 0 ? od.créditXOF.toLocaleString("fr-FR") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Vue Batch / Livre de Paie */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Effectif Traité</div>
              <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">
                {batchData.effectif} salariés
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Total Masse Salariale Brute</div>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {batchData.totalBrutXOF.toLocaleString("fr-FR")} XOF
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Total Net à Payer</div>
              <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                {batchData.totalNetAPayerXOF.toLocaleString("fr-FR")} XOF
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="text-xs text-slate-400">Coût Employeur Global</div>
              <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
                {batchData.coutTotalEmployeurXOF.toLocaleString("fr-FR")} XOF
              </div>
            </div>
          </div>

          {/* Tableau récapitulatif par salarié */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Livre de Paie Récapitulatif Mensuel</h3>
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Matricule</th>
                  <th className="px-4 py-2.5">Nom du Salarié</th>
                  <th className="px-4 py-2.5 text-right">Brut Total</th>
                  <th className="px-4 py-2.5 text-right">Cotis. Salariales</th>
                  <th className="px-4 py-2.5 text-right">Impôt Retenu</th>
                  <th className="px-4 py-2.5 text-right">Net à Payer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {batchData.bulletins.map((b) => (
                  <tr key={b.matricule} className="hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 text-cyan-400 font-bold">{b.matricule}</td>
                    <td className="px-4 py-2.5 font-sans text-white">{b.nomComplet}</td>
                    <td className="px-4 py-2.5 text-right text-slate-200">
                      {b.bulletin.salaireBrutTotal.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-rose-400">
                      -{b.bulletin.cotisationsSalarialesTotal.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-400">
                      -{b.bulletin.impôtRevenu.toLocaleString("fr-FR")}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-emerald-400">
                      {b.bulletin.salaireNetXOF.toLocaleString("fr-FR")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* OD de Paie Consolidée */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">OD de Paie Consolidée (Écriture Journal Unique)</h3>
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Compte</th>
                  <th className="px-4 py-2.5">Libellé</th>
                  <th className="px-4 py-2.5 text-right">Débit (XOF)</th>
                  <th className="px-4 py-2.5 text-right">Crédit (XOF)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {batchData.odPaieConsolidee.map((od, i) => (
                  <tr key={i}>
                    <td className="px-4 py-2.5 text-emerald-400 font-bold">{od.compte}</td>
                    <td className="px-4 py-2.5 font-sans text-slate-200">{od.libellé}</td>
                    <td className="px-4 py-2.5 text-right text-white font-bold">
                      {od.débitXOF > 0 ? od.débitXOF.toLocaleString("fr-FR") : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-white font-bold">
                      {od.créditXOF > 0 ? od.créditXOF.toLocaleString("fr-FR") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
