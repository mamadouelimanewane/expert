"use client";

import { BandeauExemple } from "@/components/dossier/ChargeurBalance";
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
  Users,
  Briefcase,
  Building2,
  HardHat,
} from "lucide-react";
import {
  evaluerIndemnitesFinCarriere,
  type SalarieIFCInput,
  type HypothesesActuariellesInput,
  type BilanActuarielIFC,
  type TypeConventionCollective,
} from "@/lib/ohada/indemnites-fin-carriere";

const HYPOTHESES_INITIALES: HypothesesActuariellesInput = {
  pays: "Côte d'Ivoire",
  anneeInventaire: 2025,
  conventionCollective: "INTERPROFESSIONNELLE_GENERALE",
  ageRetraiteLegal: 60,
  tauxActualisationAnnuelPct: 6.8,
  tauxRevalorisationSalarialeAnnuelPct: 2.5,
  tauxRotationPersonnelMoyenPct: 3.0,
  optionProvisionnementBilanciel: true,
};

const SALARIES_DEMO_AGRO: SalarieIFCInput[] = [
  {
    id: "S-01",
    matricule: "DIR-001",
    nomPrenom: "Kouassi Brou Paul",
    categorie: "CADRE",
    ageActuel: 54,
    ancienneteAnnees: 22,
    salaireBrutMensuelXOF: 1_850_000,
  },
  {
    id: "S-02",
    matricule: "FIN-002",
    nomPrenom: "Bamba Mariam",
    categorie: "CADRE",
    ageActuel: 48,
    ancienneteAnnees: 14,
    salaireBrutMensuelXOF: 1_400_000,
  },
  {
    id: "S-03",
    matricule: "PRD-003",
    nomPrenom: "Yao N'Goran",
    categorie: "AGENT_MAITRISE",
    ageActuel: 44,
    ancienneteAnnees: 12,
    salaireBrutMensuelXOF: 780_000,
  },
  {
    id: "S-04",
    matricule: "MNT-004",
    nomPrenom: "Soro Lacina",
    categorie: "AGENT_MAITRISE",
    ageActuel: 39,
    ancienneteAnnees: 7,
    salaireBrutMensuelXOF: 620_000,
  },
  {
    id: "S-05",
    matricule: "LOG-005",
    nomPrenom: "Koné Fatoumata",
    categorie: "EMPLOYE_OUVRIER",
    ageActuel: 35,
    ancienneteAnnees: 5,
    salaireBrutMensuelXOF: 450_000,
  },
  {
    id: "S-06",
    matricule: "USN-006",
    nomPrenom: "Diallo Oumar",
    categorie: "EMPLOYE_OUVRIER",
    ageActuel: 29,
    ancienneteAnnees: 3,
    salaireBrutMensuelXOF: 380_000,
  },
];

export default function IndemnitesFinCarrierePage() {
  const [hypotheses, setHypotheses] = useState<HypothesesActuariellesInput>(HYPOTHESES_INITIALES);
  const [salaries, setSalaries] = useState<SalarieIFCInput[]>(SALARIES_DEMO_AGRO);
  const [provisionNMoins1, setProvisionNMoins1] = useState<number>(18_000_000);
  const [bilan, setBilan] = useState<BilanActuarielIFC>(() =>
    evaluerIndemnitesFinCarriere(SALARIES_DEMO_AGRO, HYPOTHESES_INITIALES, 18_000_000)
  );
  const [ongletActif, setOngletActif] = useState<"SALARIES" | "NOTE16" | "ECRITURES" | "CAC">("SALARIES");
  const [loading, setLoading] = useState(false);

  const recalculer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/comptabilite/indemnites-fin-carriere", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salaries,
          hypotheses,
          provisionExercicePrecedentXOF: provisionNMoins1,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setBilan(data);
      } else {
        setBilan(evaluerIndemnitesFinCarriere(salaries, hypotheses, provisionNMoins1));
      }
    } catch {
      setBilan(evaluerIndemnitesFinCarriere(salaries, hypotheses, provisionNMoins1));
    } finally {
      setLoading(false);
    }
  };

  const updateHypothese = <K extends keyof HypothesesActuariellesInput>(
    champ: K,
    valeur: HypothesesActuariellesInput[K]
  ) => {
    const maj = { ...hypotheses, [champ]: valeur };
    setHypotheses(maj);
    setBilan(evaluerIndemnitesFinCarriere(salaries, maj, provisionNMoins1));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      <BandeauExemple texte="Les salariés affichés sont inventés ; remplacez-les par ceux du dossier." lien={{ href: "/payroll", libelle: "Fichier du personnel" }} />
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
              AUDCIF ART. 48 &amp; NOTE 16 SYSCOHADA
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Méthode des Unités de Crédit Projetées (PUC / IAS 19)
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Évaluateur d&apos;Indemnités de Fin de Carrière (IFC) &amp; Passifs Sociaux
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Projection salariale actuarielle, probabilité de présence, actualisation financière (obligations souveraines UEMOA)
            et confection automatisée de la Note 16 pour la Liasse SYSCOHADA.
          </p>
        </div>
        <button
          onClick={recalculer}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
        >
          <Calculator className="w-4 h-4" />
          {loading ? "Calcul en cours..." : "Recalculer Actuariat"}
        </button>
      </div>

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Passif Social Total (DBO)</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">
            {bilan.totalValeurActuelleObligationDBO_XOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Valeur Actuelle de l&apos;Obligation au 31/12</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Coût des Services Rendus</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {bilan.totalCoutServiceRenduAnnuelXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Current Service Cost de l&apos;exercice</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Démographie Salariale</span>
            <Users className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400">
            {bilan.effectifTotal} salariés
          </div>
          <div className="text-xs text-slate-400">
            Âge moy. : {bilan.ageMoyenAnnees} ans • Ancienneté : {bilan.ancienneteMoyenneAnnees} ans
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Provision Bilantielle</span>
            <Scale className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-purple-400">
            Compte 194
          </div>
          <div className="text-xs text-slate-400">
            Dotation N : {bilan.tableauNote16SYSCOHADA.coutDesServicesRendusExerciceXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
      </div>

      {/* Paramètres Actuariels */}
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Calculator className="w-5 h-5 text-emerald-400" /> Hypothèses Actuarielles &amp; Cadre de Calcul
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Convention Collective
            </label>
            <select
              value={hypotheses.conventionCollective}
              onChange={(e) =>
                updateHypothese("conventionCollective", e.target.value as TypeConventionCollective)
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="INTERPROFESSIONNELLE_GENERALE">Interprofessionnelle générale</option>
              <option value="BANQUES_ASSURANCES">Banques &amp; Assurances (+35%)</option>
              <option value="MINES">Secteur Minier &amp; Énergie (+25%)</option>
              <option value="BTP">BTP &amp; Travaux Publics (+10%)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Taux Actualisation UEMOA (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={hypotheses.tauxActualisationAnnuelPct}
              onChange={(e) =>
                updateHypothese("tauxActualisationAnnuelPct", Number(e.target.value) || 0)
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Revalorisation Salariale (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={hypotheses.tauxRevalorisationSalarialeAnnuelPct}
              onChange={(e) =>
                updateHypothese("tauxRevalorisationSalarialeAnnuelPct", Number(e.target.value) || 0)
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Rotation Personnel (Turnover %)
            </label>
            <input
              type="number"
              step="0.1"
              value={hypotheses.tauxRotationPersonnelMoyenPct}
              onChange={(e) =>
                updateHypothese("tauxRotationPersonnelMoyenPct", Number(e.target.value) || 0)
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Âge Légal Retraite
            </label>
            <input
              type="number"
              value={hypotheses.ageRetraiteLegal}
              onChange={(e) =>
                updateHypothese("ageRetraiteLegal", Number(e.target.value) || 60)
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Provision Exercice Précédent (XOF)
            </label>
            <input
              type="number"
              value={provisionNMoins1}
              onChange={(e) => {
                const val = Number(e.target.value) || 0;
                setProvisionNMoins1(val);
                setBilan(evaluerIndemnitesFinCarriere(salaries, hypotheses, val));
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex items-center pt-6">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-300">
              <input
                type="checkbox"
                checked={hypotheses.optionProvisionnementBilanciel}
                onChange={(e) => updateHypothese("optionProvisionnementBilanciel", e.target.checked)}
                className="w-4 h-4 rounded text-emerald-500 bg-slate-950 border-slate-700 focus:ring-emerald-500"
              />
              Inscrire la provision au bilan (Compte 194)
            </label>
          </div>
        </div>
      </div>

      {/* Onglets de Restitution */}
      <div className="space-y-4">
        <div className="flex border-b border-slate-800 gap-6 text-sm font-semibold">
          <button
            onClick={() => setOngletActif("SALARIES")}
            className={`pb-3 transition ${
              ongletActif === "SALARIES"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Détail Nominatif des Salariés ({bilan.detailsSalaries.length})
          </button>
          <button
            onClick={() => setOngletActif("NOTE16")}
            className={`pb-3 transition ${
              ongletActif === "NOTE16"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Note 16 des Annexes SYSCOHADA (Variation de l&apos;Obligation)
          </button>
          <button
            onClick={() => setOngletActif("ECRITURES")}
            className={`pb-3 transition ${
              ongletActif === "ECRITURES"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Écritures Comptables SYSCOHADA (6914 / 194)
          </button>
          <button
            onClick={() => setOngletActif("CAC")}
            className={`pb-3 transition ${
              ongletActif === "CAC"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Points d&apos;Audit CAC &amp; Recommandations
          </button>
        </div>

        {/* Onglet 1 : Détail Nominatif */}
        {ongletActif === "SALARIES" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base">
              Calcul Actuariel Individuel selon la Méthode PUC (Projected Unit Credit)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Salarié</th>
                    <th className="py-2.5 px-3">Catégorie</th>
                    <th className="py-2.5 px-3">Âge / Anc.</th>
                    <th className="py-2.5 px-3">Salaire Actuel</th>
                    <th className="py-2.5 px-3">Salaire Projeté</th>
                    <th className="py-2.5 px-3">Indemnité Projetée</th>
                    <th className="py-2.5 px-3">Proba. Présence</th>
                    <th className="py-2.5 px-3 text-emerald-400 font-bold">Passif DBO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  {bilan.detailsSalaries.map((det) => (
                    <tr key={det.salarie.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-sans font-semibold text-white">
                        {det.salarie.nomPrenom}
                        <div className="text-[11px] text-slate-400">{det.salarie.matricule}</div>
                      </td>
                      <td className="py-2.5 px-3 font-sans text-slate-300">
                        {det.salarie.categorie}
                      </td>
                      <td className="py-2.5 px-3">
                        {det.salarie.ageActuel} ans / {det.salarie.ancienneteAnnees} ans
                      </td>
                      <td className="py-2.5 px-3">
                        {det.salarie.salaireBrutMensuelXOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {det.salaireProjeteFinCarriereMensuelXOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3 text-blue-300">
                        {det.indemniteProjeteeALaRetraiteXOF.toLocaleString("fr-FR")} XOF
                      </td>
                      <td className="py-2.5 px-3">
                        {det.probabilitePresencePct} %
                      </td>
                      <td className="py-2.5 px-3 font-bold text-emerald-400">
                        {det.valeurActuelleProbableDBO_XOF.toLocaleString("fr-FR")} XOF
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Onglet 2 : Note 16 SYSCOHADA */}
        {ongletActif === "NOTE16" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-6">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              Note 16 des Annexes : Tableau de Variation de l&apos;Obligation au Titre des Avantages du Personnel
            </h3>
            <div className="max-w-2xl divide-y divide-slate-800 text-sm font-mono bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div className="py-3 flex justify-between">
                <span className="font-sans text-slate-300">Obligation au début de l&apos;exercice :</span>
                <span className="text-white font-bold">
                  {bilan.tableauNote16SYSCOHADA.obligationDebutExerciceXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="font-sans text-slate-300">+ Coût des services rendus (Service Cost) :</span>
                <span className="text-emerald-400 font-bold">
                  +{bilan.tableauNote16SYSCOHADA.coutDesServicesRendusExerciceXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="font-sans text-slate-300">+ Coût financier d&apos;intérêt (Désactualisation) :</span>
                <span className="text-amber-400 font-bold">
                  +{bilan.tableauNote16SYSCOHADA.coutFinancierInteretXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="font-sans text-slate-300">- Indemnités payées au cours de l&apos;exercice :</span>
                <span className="text-blue-400 font-bold">
                  -{bilan.tableauNote16SYSCOHADA.indemnitesPayeesExerciceXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <div className="py-3 flex justify-between">
                <span className="font-sans text-slate-300">+/- Écarts actuariels (changement d&apos;hypothèses) :</span>
                <span className="text-purple-400 font-bold">
                  +{bilan.tableauNote16SYSCOHADA.ecartsActuarielsExerciceXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
              <div className="py-3 flex justify-between bg-slate-900/60 px-3 rounded-lg border-t border-slate-700">
                <span className="font-sans font-bold text-white">Obligation à la clôture de l&apos;exercice (DBO) :</span>
                <span className="text-emerald-400 font-black text-base">
                  {bilan.tableauNote16SYSCOHADA.obligationClotureExerciceXOF.toLocaleString("fr-FR")} XOF
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Onglet 3 : Écritures */}
        {ongletActif === "ECRITURES" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Scale className="w-5 h-5 text-blue-400" /> Écritures Comptables d&apos;Inventaire SYSCOHADA (31 Décembre)
            </h3>
            {bilan.ecrituresComptablesCloture.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                Aucune écriture bilantielle requise (Option hors bilan Note 16 activée ou provision existante suffisante).
              </div>
            ) : (
              <div className="divide-y divide-slate-800 text-xs">
                {bilan.ecrituresComptablesCloture.map((ecr, i) => (
                  <div key={i} className="py-3 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-white bg-slate-950 px-2 py-1 rounded mr-3 border border-slate-800">
                        {ecr.compte}
                      </span>
                      <span className="text-slate-200">{ecr.libelle}</span>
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
            )}
          </div>
        )}

        {/* Onglet 4 : CAC */}
        {ongletActif === "CAC" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" /> Points de Contrôle du Commissaire aux Comptes &amp; Gouvernance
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
