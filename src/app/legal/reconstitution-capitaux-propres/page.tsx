"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileText,
  Layers,
  Scale,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  auditerEtReconstituerCapitauxPropres,
  type StructureHautBilanInput,
  type BilanCompletReconstitution,
  type FormeSocieteAlerte,
} from "@/lib/ohada/reconstitution-capitaux-propres";

const STRUCTURE_INITIALE: StructureHautBilanInput = {
  formeJuridique: "SA_AVEC_CONSEIL",
  capitalSocialXOF: 50_000_000,
  primesEmissionXOF: 0,
  reservesLegaleEtStatutaireXOF: 5_000_000,
  autresReservesXOF: 2_000_000,
  reportANouveauSoldeXOF: -25_000_000,
  resultatNetExerciceXOF: -15_000_000,
  provisionsReglementeesXOF: 0,
  comptesCourantsAssociesBloquablesXOF: 30_000_000,
  valeurNetteComptableImmobilisationsXOF: 40_000_000,
  valeurVenaleEstimeeImmobilisationsXOF: 65_000_000,
  dateApprobationComptesAGO: "2025-06-15",
  dateClotureExerciceConstate: "2024-12-31",
};

export default function ReconstitutionCapitauxPropresPage() {
  const [structure, setStructure] = useState<StructureHautBilanInput>(STRUCTURE_INITIALE);
  const [bilan, setBilan] = useState<BilanCompletReconstitution>(() =>
    auditerEtReconstituerCapitauxPropres(STRUCTURE_INITIALE)
  );
  const [ongletActif, setOngletActif] = useState<"SCENARIOS" | "CALENDRIER" | "RESOLUTIONS" | "SANCTIONS">("SCENARIOS");
  const [loading, setLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const recalculer = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/legal/reconstitution-capitaux-propres", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ structure }),
      });
      if (res.ok) {
        const data = await res.json();
        setBilan(data);
      } else {
        setBilan(auditerEtReconstituerCapitauxPropres(structure));
      }
    } catch {
      setBilan(auditerEtReconstituerCapitauxPropres(structure));
    } finally {
      setLoading(false);
    }
  };

  const updateChamp = <K extends keyof StructureHautBilanInput>(
    champ: K,
    valeur: StructureHautBilanInput[K]
  ) => {
    const maj = { ...structure, [champ]: valeur };
    setStructure(maj);
    setBilan(auditerEtReconstituerCapitauxPropres(maj));
  };

  const copierResolution = (texte: string, idx: number) => {
    navigator.clipboard.writeText(texte);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2500);
  };

  const diag = bilan.diagnostic;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 space-y-8">
      {/* En-tête */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <Link
            href="/legal/controleur-legalite"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour au Contrôleur de Légalité
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
              AUSCGIE ART. 664-668 &amp; ART. 371-375
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Procédure d&apos;Alerte &amp; Reconstitution des Capitaux Propres
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Simulateur de Reconstitution des Fonds Propres &amp; Procédure d&apos;Alerte
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Détection automatique du péril de capitaux propres inférieurs à la moitié du capital,
            chronologie légale impérative (4 mois / 2 ans), 4 scénarios de restructuration du haut de bilan et rédaction des résolutions d&apos;AGE.
          </p>
        </div>
        <button
          onClick={recalculer}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
        >
          <Scale className="w-4 h-4" />
          {loading ? "Calcul..." : "Recalculer Diagnostic"}
        </button>
      </div>

      {/* Bandeau d'alerte si CP < 50% */}
      {diag.situationAlerteDeclenchee && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <div className="font-bold text-sm text-rose-200">
              ⚠️ ALERTE LÉGALE IMPÉRATIVE : CAPITAUX PROPRES INFÉRIEURS À LA MOITIÉ DU CAPITAL ({diag.articleApplicableAUSCGIE})
            </div>
            <p>
              Les capitaux propres s&apos;élèvent à <strong>{diag.capitauxPropresActuelsXOF.toLocaleString("fr-FR")} XOF</strong> pour un seuil légal minimal de <strong>{diag.seuilLegalMoitieCapitalXOF.toLocaleString("fr-FR")} XOF</strong>.
              Les dirigeants ont l&apos;obligation légale de convoquer l&apos;Assemblée Générale Extraordinaire avant le <strong>{diag.delaiLimiteConvocationAGE}</strong> sous peine de poursuites pénales (Art. 890 AUSCGIE).
            </p>
          </div>
        </div>
      )}

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Capitaux Propres Actuels</span>
            <Scale className="w-4 h-4 text-rose-400" />
          </div>
          <div className={`text-2xl font-black ${diag.capitauxPropresActuelsXOF < 0 ? "text-rose-500" : "text-amber-400"}`}>
            {diag.capitauxPropresActuelsXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">
            Seuil 50% légal : {diag.seuilLegalMoitieCapitalXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Ratio Fonds Propres / Capital</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {diag.ratioCapitauxPropresSurCapitalPct} %
          </div>
          <div className="text-xs text-slate-400">
            Minimum légal requis : 50.00 %
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Déficit à Combler</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">
            {diag.deficitPourAtteindreMoitieCapitalXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Pour atteindre la moitié du capital</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Date Butoir AGE (4 mois)</span>
            <Calendar className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xl font-bold text-purple-300 font-mono">
            {diag.delaiLimiteConvocationAGE}
          </div>
          <div className="text-xs text-slate-400">Régularisation max : {diag.delaiLimiteRegularisation2Ans}</div>
        </div>
      </div>

      {/* Saisie Haut de Bilan */}
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Building2 className="w-5 h-5 text-emerald-400" /> Structure Financière du Haut de Bilan
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Forme Juridique
            </label>
            <select
              value={structure.formeJuridique}
              onChange={(e) => updateChamp("formeJuridique", e.target.value as FormeSocieteAlerte)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="SA_AVEC_CONSEIL">SA avec Conseil d&apos;Administration (Art. 664)</option>
              <option value="SA_ADMINISTRATEUR_GENERAL">SA avec Administrateur Général (Art. 664)</option>
              <option value="SARL">SARL (Art. 371)</option>
              <option value="SAS">SAS (Société par Actions Simplifiée)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Capital Social (XOF)
            </label>
            <input
              type="number"
              value={structure.capitalSocialXOF}
              onChange={(e) => updateChamp("capitalSocialXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Réserves Légale &amp; Statutaire (XOF)
            </label>
            <input
              type="number"
              value={structure.reservesLegaleEtStatutaireXOF}
              onChange={(e) => updateChamp("reservesLegaleEtStatutaireXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Autres Réserves (XOF)
            </label>
            <input
              type="number"
              value={structure.autresReservesXOF}
              onChange={(e) => updateChamp("autresReservesXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Report à Nouveau (Solde XOF)
            </label>
            <input
              type="number"
              value={structure.reportANouveauSoldeXOF}
              onChange={(e) => updateChamp("reportANouveauSoldeXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Résultat Net de l&apos;Exercice (XOF)
            </label>
            <input
              type="number"
              value={structure.resultatNetExerciceXOF}
              onChange={(e) => updateChamp("resultatNetExerciceXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Comptes Courants Bloquables (XOF)
            </label>
            <input
              type="number"
              value={structure.comptesCourantsAssociesBloquablesXOF}
              onChange={(e) => updateChamp("comptesCourantsAssociesBloquablesXOF", Number(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              Date AGO Approbation Comptes
            </label>
            <input
              type="date"
              value={structure.dateApprobationComptesAGO}
              onChange={(e) => updateChamp("dateApprobationComptesAGO", e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Onglets Dynamiques */}
      <div className="space-y-4">
        <div className="flex border-b border-slate-800 gap-6 text-sm font-semibold">
          <button
            onClick={() => setOngletActif("SCENARIOS")}
            className={`pb-3 transition ${
              ongletActif === "SCENARIOS"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            4 Scénarios de Restructuration Financière
          </button>
          <button
            onClick={() => setOngletActif("CALENDRIER")}
            className={`pb-3 transition ${
              ongletActif === "CALENDRIER"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Calendrier Impératif de la Procédure d&apos;Alerte
          </button>
          <button
            onClick={() => setOngletActif("RESOLUTIONS")}
            className={`pb-3 transition ${
              ongletActif === "RESOLUTIONS"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Projets de Résolutions d&apos;AGE
          </button>
          <button
            onClick={() => setOngletActif("SANCTIONS")}
            className={`pb-3 transition ${
              ongletActif === "SANCTIONS"
                ? "border-b-2 border-emerald-400 text-emerald-400"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Sanctions Pénales (Art. 890) &amp; Recommandations CAC
          </button>
        </div>

        {/* Onglet 1 : Scénarios */}
        {ongletActif === "SCENARIOS" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.values(bilan.scenarios).map((sc, i) => (
              <div
                key={i}
                className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-base">{sc.nomScenario}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        sc.estConformeSeuil50Pct
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                      }`}
                    >
                      {sc.estConformeSeuil50Pct ? "Ratio Conforme (>=50%)" : "Insuffisant"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{sc.description}</p>

                  <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                    <div className="bg-slate-950 p-2 rounded border border-slate-800">
                      <div className="text-slate-400">Nouveau Capital :</div>
                      <div className="font-mono font-bold text-white">
                        {sc.nouveauCapitalSocialXOF.toLocaleString("fr-FR")} XOF
                      </div>
                    </div>
                    <div className="bg-slate-950 p-2 rounded border border-slate-800">
                      <div className="text-slate-400">Nouveaux Fonds Propres :</div>
                      <div className="font-mono font-bold text-emerald-400">
                        {sc.nouveauxCapitauxPropresXOF.toLocaleString("fr-FR")} XOF ({sc.nouveauRatioPct}%)
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <div className="text-xs font-bold text-slate-300 mb-1">Écritures SYSCOHADA :</div>
                    <div className="space-y-1 font-mono text-[11px] bg-slate-950 p-2 rounded border border-slate-800">
                      {sc.impactsComptablesSYSCOHADA.map((imp, idx) => (
                        <div key={idx} className="flex justify-between text-slate-300">
                          <span>
                            <strong className="text-white">{imp.compte}</strong> {imp.libelle}
                          </span>
                          <span className={imp.debitXOF > 0 ? "text-emerald-400" : "text-blue-400"}>
                            {imp.debitXOF > 0 ? `D: ${imp.debitXOF.toLocaleString("fr-FR")}` : `C: ${imp.creditXOF.toLocaleString("fr-FR")}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800">
                  <div className="text-xs font-bold text-slate-300 mb-1">Étapes Juridiques :</div>
                  <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-0.5">
                    {sc.etapesJuridiques.map((etp, idx) => (
                      <li key={idx}>{etp}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Onglet 2 : Calendrier */}
        {ongletActif === "CALENDRIER" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-6">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-400" />
              Chronologie Légale Impérative de la Procédure (AUSCGIE)
            </h3>
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  1
                </div>
                <div>
                  <div className="font-bold text-white text-sm">
                    Approbation des comptes annuels par l&apos;AGO ({structure.dateApprobationComptesAGO})
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Constatation formelle des pertes de l&apos;exercice ({structure.resultatNetExerciceXOF.toLocaleString("fr-FR")} XOF) et du solde des capitaux propres devenus inférieurs à la moitié du capital social.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-rose-500/40 flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  2
                </div>
                <div>
                  <div className="font-bold text-rose-300 text-sm">
                    Date Limite de Convocation de l&apos;AGE : {diag.delaiLimiteConvocationAGE} (Délai de 4 mois)
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Les dirigeants doivent consulter les associés sur la dissolution anticipée de la société. En cas d&apos;omission, le Commissaire aux Comptes est tenu de convoquer l&apos;AGE. Risque de sanctions pénales (Art. 890).
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  3
                </div>
                <div>
                  <div className="font-bold text-white text-sm">
                    Dépôt au Greffe du RCCM et Publication Légale (Sous 15 jours après l&apos;AGE)
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    La décision de non-dissolution et de poursuite de l&apos;activité doit être publiée dans un Journal d&apos;Annonces Légales (JAL) et déposée en annexe au Registre du Commerce et du Crédit Mobilier.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-emerald-500/40 flex items-start gap-4">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  4
                </div>
                <div>
                  <div className="font-bold text-emerald-300 text-sm">
                    Délai Ultime de Régularisation des Fonds Propres : {diag.delaiLimiteRegularisation2Ans} (Clôture de N+2)
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Au plus tard à la clôture du deuxième exercice suivant celui de la constatation des pertes, la société doit avoir régularisé ses fonds propres ($\ge 50\%$ du capital) ou réduit son capital. À défaut, tout créancier ou intéressé peut saisir le tribunal pour faire prononcer la dissolution judiciaire de la société.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Onglet 3 : Résolutions AGE */}
        {ongletActif === "RESOLUTIONS" && (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-400" />
              Modèles de Résolutions d&apos;AGE (Conformes AUSCGIE)
            </h3>
            <div className="space-y-4">
              {bilan.projetsResolutionsAGE.map((res, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400 text-sm">
                      Résolution N° {res.numero} : {res.titre}
                    </span>
                    <button
                      onClick={() => copierResolution(res.texteResolution, idx)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Copié !
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copier
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed font-serif bg-slate-900/50 p-3 rounded border border-slate-800">
                    &laquo; {res.texteResolution} &raquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Onglet 4 : Sanctions & CAC */}
        {ongletActif === "SANCTIONS" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-400" />
                Sanctions Pénales &amp; Responsabilité des Dirigeants (Art. 890 AUSCGIE)
              </h3>
              <div className="space-y-3">
                {diag.sanctionsEtRisquesPenaux.map((sanc, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 flex-shrink-0 text-rose-400 mt-0.5" />
                    <span>{sanc}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                Rôle du Commissaire aux Comptes (Procédure d&apos;Alerte Art. 153)
              </h3>
              <div className="space-y-3">
                {bilan.recommandationsCAC.map((recom, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-400 mt-0.5" />
                    <span>{recom}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
