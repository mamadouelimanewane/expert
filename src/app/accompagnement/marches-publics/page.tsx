"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Scale,
  ShieldCheck,
} from "lucide-react";
import {
  determinerSeuils,
  evaluerConformiteOffre,
  type ChecklistItem,
  type DossierMarchePublic,
  type RegimeMarchePublic,
  type ResultatConformite,
  type TypeMarche,
} from "@/lib/ohada/marches-publics";

const REGIMES: { value: RegimeMarchePublic; label: string }[] = [
  { value: "ARMP_SENEGAL", label: "Sénégal — ARCOP / Code des Marchés" },
  { value: "DGMP_COTE_IVOIRE", label: "Côte d'Ivoire — DGMP / ANRMP" },
  { value: "ARCOP_BURKINA", label: "Burkina Faso — ARCOP" },
  { value: "PASSATION_CAMEROUN", label: "Cameroun — ARMP / MINMAP" },
  { value: "ARMP_MALI", label: "Mali — ARMDS" },
  { value: "ANRMP_TOGO", label: "Togo — ARC-MP" },
];

const TYPES_MARCHE: { value: TypeMarche; label: string }[] = [
  { value: "FOURNITURES", label: "Fournitures & Équipements" },
  { value: "TRAVAUX", label: "Travaux & BTP" },
  { value: "SERVICES", label: "Services courants" },
  { value: "PRESTATIONS_INTELLECTUELLES", label: "Prestations intellectuelles / Études" },
];

const INITIAL_FORM: DossierMarchePublic = {
  intitule: "Fourniture et déploiement d'équipements informatiques et serveurs",
  typeMarche: "FOURNITURES",
  regime: "ARMP_SENEGAL",
  montantEstimatifXOF: 185_000_000,
  delaiExecutionJours: 60,
  cautionnementProvisoire: 2,
  cautionnementDefinitif: 5,
  criteresSelection: ["Capacité technique", "Capacité financière", "Références similaires"],
  soumisSeuil: "AOO",
};

export default function MarchesPublicsPage() {
  const [form, setForm] = useState<DossierMarchePublic>(INITIAL_FORM);
  const [resultat, setResultat] = useState<ResultatConformite>(() =>
    evaluerConformiteOffre(INITIAL_FORM)
  );
  const [statutsChecklist, setStatutsChecklist] = useState<
    Record<number, ChecklistItem["statut"]>
  >({});
  const [loading, setLoading] = useState(false);

  const analyserConformite = async () => {
    setLoading(true);
    const seuilDetecte = determinerSeuils(form.montantEstimatifXOF, form.regime);
    const payload: DossierMarchePublic = { ...form, soumisSeuil: seuilDetecte };

    try {
      const res = await fetch("/api/accompagnement/marches-publics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("API indisponible");
      const data = (await res.json()) as ResultatConformite;
      setResultat(data);
      setStatutsChecklist({});
    } catch {
      setResultat(evaluerConformiteOffre(payload));
      setStatutsChecklist({});
    } finally {
      setLoading(false);
    }
  };

  const toggleItemStatut = (index: number) => {
    setStatutsChecklist((prev) => {
      const current = prev[index] ?? resultat.checklistConformite[index]?.statut ?? "A_VERIFIER";
      const next: ChecklistItem["statut"] =
        current === "A_VERIFIER" ? "OK" : current === "OK" ? "MANQUANT" : "A_VERIFIER";
      return { ...prev, [index]: next };
    });
  };

  const scoreInteractif = useMemo(() => {
    const total = resultat.checklistConformite.length;
    if (total === 0) return 0;
    const okCount = resultat.checklistConformite.filter(
      (item, idx) => (statutsChecklist[idx] ?? item.statut) === "OK"
    ).length;
    return Math.round((okCount / total) * 100);
  }, [resultat.checklistConformite, statutsChecklist]);

  const categories = ["Pièces administratives", "Offre technique", "Offre financière"] as const;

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
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              COMMANDE PUBLIQUE UEMOA / CEMAC
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
              {REGIMES.find((r) => r.value === form.regime)?.label}
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Conformateur d&apos;Offres — Marchés Publics OHADA
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Vérification des seuils réglementaires, pièces DC1/DC2, cautionnements et checklist éliminatoire avant dépôt des plis
          </p>
        </div>
        <button
          type="button"
          onClick={analyserConformite}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {loading ? "Analyse en cours..." : "Analyser la conformité"}
        </button>
      </div>

      {/* Formulaire */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-400" /> Paramètres de l&apos;Appel d&apos;Offres
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Intitulé du marché</label>
            <input
              type="text"
              value={form.intitule}
              onChange={(e) => setForm({ ...form, intitule: e.target.value })}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nature du marché</label>
            <select
              value={form.typeMarche}
              onChange={(e) => setForm({ ...form, typeMarche: e.target.value as TypeMarche })}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 outline-none"
            >
              {TYPES_MARCHE.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Autorité / Code des Marchés</label>
            <select
              value={form.regime}
              onChange={(e) => setForm({ ...form, regime: e.target.value as RegimeMarchePublic })}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white focus:border-emerald-500 outline-none"
            >
              {REGIMES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Montant estimatif (XOF)</label>
            <input
              type="number"
              min={0}
              value={form.montantEstimatifXOF}
              onChange={(e) =>
                setForm({ ...form, montantEstimatifXOF: Number(e.target.value) || 0 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Délai d&apos;exécution (jours)</label>
            <input
              type="number"
              min={1}
              value={form.delaiExecutionJours}
              onChange={(e) =>
                setForm({ ...form, delaiExecutionJours: Number(e.target.value) || 1 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cautionnement provisoire (%)</label>
            <input
              type="number"
              step={0.5}
              min={0}
              value={form.cautionnementProvisoire}
              onChange={(e) =>
                setForm({ ...form, cautionnementProvisoire: Number(e.target.value) || 0 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cautionnement définitif (%)</label>
            <input
              type="number"
              step={0.5}
              min={0}
              value={form.cautionnementDefinitif}
              onChange={(e) =>
                setForm({ ...form, cautionnementDefinitif: Number(e.target.value) || 0 })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Score de conformité (checklist)</div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              scoreInteractif >= 80
                ? "text-emerald-400"
                : scoreInteractif >= 40
                  ? "text-amber-400"
                  : "text-rose-400"
            }`}
          >
            {scoreInteractif} %
          </div>
          <div className="text-xs text-slate-500 mt-1">Cliquez les items ci-dessous pour pointer</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Procédure détectée</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">{resultat.typeProcedure}</div>
          <div className="text-xs text-slate-500 mt-1">Selon seuils harmonisés UEMOA</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Cautionnement provisoire</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {resultat.montantCautionnementXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-500 mt-1">{form.cautionnementProvisoire}% du montant estimatif</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Délai min. de dépôt</div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {resultat.delaiDepotMinJours} jours
          </div>
          <div className="text-xs text-slate-500 mt-1">À compter de la publication de l&apos;avis</div>
        </div>
      </div>

      {/* Alertes & Recommandations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" /> Alertes éliminatoires &amp; vigilance
          </h3>
          {resultat.alertes.length === 0 ? (
            <p className="text-xs text-emerald-400">
              Aucune alerte critique détectée sur les paramètres financiers et délais.
            </p>
          ) : (
            <ul className="space-y-2">
              {resultat.alertes.map((alerte, i) => (
                <li
                  key={i}
                  className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3"
                >
                  {alerte}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Recommandations stratégiques
          </h3>
          <ul className="space-y-2">
            {resultat.recommandations.map((rec, i) => (
              <li
                key={i}
                className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3"
              >
                {rec}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Tableau des pièces administratives */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Pièces administratives requises ({resultat.piecesRequises.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Pièce</th>
                <th className="px-4 py-3">Caractère</th>
                <th className="px-4 py-3">Validité</th>
                <th className="px-4 py-3">Observation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {resultat.piecesRequises.map((p) => (
                <tr key={p.code} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono font-bold text-emerald-400">{p.code}</td>
                  <td className="px-4 py-3 text-white font-medium">{p.libelle}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        p.obligatoire
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {p.obligatoire ? "Obligatoire" : "Recommandée"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-300">
                    {p.validiteMois === undefined
                      ? "—"
                      : p.validiteMois === 0
                        ? "Durée offre + 30j"
                        : `${p.validiteMois} mois`}
                  </td>
                  <td className="px-4 py-3 text-slate-400">{p.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Checklist interactive */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-amber-400" /> Checklist de contrôle avant dépôt
          </h3>
          <span className="text-xs text-slate-400">
            Cliquer sur un item pour basculer : À vérifier → OK → Manquant
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <div key={cat} className="bg-slate-950/60 border border-slate-800 rounded-lg p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">{cat}</h4>
              <div className="space-y-2">
                {resultat.checklistConformite.map((item, idx) => {
                  if (item.categorie !== cat) return null;
                  const statut = statutsChecklist[idx] ?? item.statut;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleItemStatut(idx)}
                      className="w-full text-left p-3 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-medium text-white">{item.item}</span>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold ${
                            statut === "OK"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : statut === "MANQUANT"
                                ? "bg-rose-500/20 text-rose-400"
                                : "bg-amber-500/20 text-amber-400"
                          }`}
                        >
                          {statut}
                        </span>
                      </div>
                      {item.details && <p className="text-[11px] text-slate-400">{item.details}</p>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Références réglementaires */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Scale className="w-4 h-4 text-blue-400" /> Références réglementaires applicables
        </h3>
        <ul className="space-y-1.5">
          {resultat.referencesReglementaires.map((ref, idx) => (
            <li key={idx} className="text-xs text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>{ref}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
