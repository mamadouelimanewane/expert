"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  Building,
  TrendingUp,
  FileSpreadsheet,
  Award,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Calendar,
  Layers,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import {
  genererPlaquetteAnnuelle,
  type ClientPlaquetteInput,
  type RapportPlaquetteComplet,
} from "@/lib/ohada/plaquette-annuelle-comptes";

const CLIENT_EXEMPLE: ClientPlaquetteInput = {
  raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE",
  formeJuridique: "Société Anonyme avec Conseil d'Administration",
  nif: "CI-0019284756",
  rccm: "CI-ABJ-2018-B-14892",
  pays: "Côte d'Ivoire",
  ville: "Abidjan (Plateau)",
  secteurActivite: "Agro-Transformation & Conditionnement Alimentaire",
  nomCabinetExpert: "CABINET EXPERT OHADA 360",
  nomExpertSignataire: "Dr. Mamadou Ewane, Expert-Comptable Diplômé",
  numeroOrdreExpert: "Ordre National des Experts-Comptables (ONECCA-CI N° 458)",
  dateAttestation: "2025-04-20",
  historique3Ans: [
    {
      annee: 2022,
      chiffreAffairesXOF: 410_000_000,
      achatsConsommesXOF: 175_000_000,
      margeBruteXOF: 235_000_000,
      servicesExterieursXOF: 85_000_000,
      valeurAjouteeXOF: 150_000_000,
      chargesPersonnelXOF: 95_000_000,
      excedentBrutExploitationEBE_XOF: 55_000_000,
      dotationsAmortissementsProvisionsXOF: 20_000_000,
      resultatExploitationXOF: 35_000_000,
      produitsFinanciersXOF: 1_500_000,
      chargesFinancieresXOF: 8_500_000,
      resultatFinancierXOF: -7_000_000,
      resultatActivitesOrdinairesRAO_XOF: 28_000_000,
      resultatHorsActivitesOrdinairesHAO_XOF: 0,
      impotSurResultatXOF: 7_000_000,
      resultatNetXOF: 21_000_000,
      capaciteAutofinancementCAF_XOF: 41_000_000,
    },
    {
      annee: 2023,
      chiffreAffairesXOF: 480_000_000,
      achatsConsommesXOF: 195_000_000,
      margeBruteXOF: 285_000_000,
      servicesExterieursXOF: 98_000_000,
      valeurAjouteeXOF: 187_000_000,
      chargesPersonnelXOF: 110_000_000,
      excedentBrutExploitationEBE_XOF: 77_000_000,
      dotationsAmortissementsProvisionsXOF: 24_000_000,
      resultatExploitationXOF: 53_000_000,
      produitsFinanciersXOF: 2_000_000,
      chargesFinancieresXOF: 9_000_000,
      resultatFinancierXOF: -7_000_000,
      resultatActivitesOrdinairesRAO_XOF: 46_000_000,
      resultatHorsActivitesOrdinairesHAO_XOF: 0,
      impotSurResultatXOF: 11_500_000,
      resultatNetXOF: 34_500_000,
      capaciteAutofinancementCAF_XOF: 58_500_000,
    },
    {
      annee: 2024,
      chiffreAffairesXOF: 560_000_000,
      achatsConsommesXOF: 220_000_000,
      margeBruteXOF: 340_000_000,
      servicesExterieursXOF: 115_000_000,
      valeurAjouteeXOF: 225_000_000,
      chargesPersonnelXOF: 130_000_000,
      excedentBrutExploitationEBE_XOF: 95_000_000,
      dotationsAmortissementsProvisionsXOF: 28_000_000,
      resultatExploitationXOF: 67_000_000,
      produitsFinanciersXOF: 3_000_000,
      chargesFinancieresXOF: 10_000_000,
      resultatFinancierXOF: -7_000_000,
      resultatActivitesOrdinairesRAO_XOF: 60_000_000,
      resultatHorsActivitesOrdinairesHAO_XOF: 0,
      impotSurResultatXOF: 15_000_000,
      resultatNetXOF: 45_000_000,
      capaciteAutofinancementCAF_XOF: 73_000_000,
    },
  ],
  bilanActuel: {
    actifImmobiliseNetXOF: 180_000_000,
    stocksNetXOF: 65_000_000,
    creancesClientsNetXOF: 85_000_000,
    autresCreancesNetXOF: 15_000_000,
    tresorerieActifXOF: 48_000_000,
    totalActifXOF: 393_000_000,

    capitauxPropresXOF: 215_000_000,
    dettesFinancieresStablesXOF: 45_000_000,
    dettesFournisseursXOF: 82_000_000,
    dettesFiscalesSocialesXOF: 45_000_000,
    tresoreriePassifXOF: 6_000_000,
    totalPassifXOF: 393_000_000,
  },
  bilanNMoins1: {
    actifImmobiliseNetXOF: 160_000_000,
    stocksNetXOF: 55_000_000,
    creancesClientsNetXOF: 75_000_000,
    autresCreancesNetXOF: 12_000_000,
    tresorerieActifXOF: 32_000_000,
    totalActifXOF: 334_000_000,

    capitauxPropresXOF: 170_000_000,
    dettesFinancieresStablesXOF: 50_000_000,
    dettesFournisseursXOF: 72_000_000,
    dettesFiscalesSocialesXOF: 37_000_000,
    tresoreriePassifXOF: 5_000_000,
    totalPassifXOF: 334_000_000,
  },
};

export default function PlaquetteAnnuellePage() {
  const [client, setClient] = useState<ClientPlaquetteInput>(CLIENT_EXEMPLE);
  const [plaquette, setPlaquette] = useState<RapportPlaquetteComplet>(() =>
    genererPlaquetteAnnuelle(CLIENT_EXEMPLE)
  );
  const [ongletActif, setOngletActif] = useState<
    "ATTESTATION" | "SIG" | "BILAN" | "RATIOS" | "CONSEIL"
  >("ATTESTATION");

  const imprimer = () => {
    window.print();
  };

  const r = plaquette.ratiosN;
  const donneesN = client.historique3Ans[client.historique3Ans.length - 1];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 md:p-10 space-y-8 print:bg-white print:text-black print:p-0 print:space-y-6">
      {/* En-tête de contrôle (masqué à l'impression) */}
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 print:hidden">
        <div>
          <Link
            href="/reporting/mensuel"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-emerald-400 mb-3"
          >
            <ArrowLeft className="w-4 h-4" /> Retour au Reporting
          </Link>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              LIVRABLE EXÉCUTIF D&apos;ÉLITE
            </span>
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300">
              Norme ISRE 2400 / ONECCA &amp; SYSCOHADA Révisé
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Plaquette Annuelle des Comptes &amp; Rapport de Gestion
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Présentation visuelle des états financiers, SIG triennaux, équilibres bilantiels (FRNG/BFR/TN), ratios bancaires et attestation officielle de l&apos;Expert-Comptable.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={imprimer}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm transition-all shadow-lg shadow-emerald-950"
          >
            <Printer className="w-4 h-4" /> Imprimer / Exporter PDF
          </button>
        </div>
      </div>

      {/* Cartes KPI Synthétiques (masquées à l'impression pour privilégier la mise en page formelle) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 print:hidden">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Chiffre d&apos;Affaires {plaquette.exerciceCloture}</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {donneesN.chiffreAffairesXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-emerald-400 font-semibold">
            +{plaquette.evolutionCA_N_vs_NMoins1_Pct}% vs N-1
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>EBE (Rentabilité brute)</span>
            <Sparkles className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-blue-400">
            {donneesN.excedentBrutExploitationEBE_XOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">Marge d&apos;EBE : {r.margeEbePct}%</div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Trésorerie Nette</span>
            <Scale className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-400">
            {r.tresorerieNetteXOF.toLocaleString("fr-FR")} XOF
          </div>
          <div className="text-xs text-slate-400">
            FRNG : {r.frngXOF.toLocaleString("fr-FR")} | BFR : {r.bfrXOF.toLocaleString("fr-FR")}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center justify-between">
            <span>Score Financier</span>
            <Award className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400">
            {r.scoreGlobal}
          </div>
          <div className="text-xs text-slate-400">Autonomie : {r.autonomieFinancierePct}%</div>
        </div>
      </div>

      {/* Onglets de Navigation (masqués à l'impression) */}
      <div className="border-b border-slate-800 flex gap-6 text-sm font-semibold print:hidden">
        <button
          onClick={() => setOngletActif("ATTESTATION")}
          className={`pb-3 transition ${
            ongletActif === "ATTESTATION"
              ? "border-b-2 border-emerald-400 text-emerald-400"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Page de Garde &amp; Attestation de l&apos;Expert-Comptable
        </button>
        <button
          onClick={() => setOngletActif("SIG")}
          className={`pb-3 transition ${
            ongletActif === "SIG"
              ? "border-b-2 border-emerald-400 text-emerald-400"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Soldes Intermédiaires de Gestion (3 Ans)
        </button>
        <button
          onClick={() => setOngletActif("BILAN")}
          className={`pb-3 transition ${
            ongletActif === "BILAN"
              ? "border-b-2 border-emerald-400 text-emerald-400"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Équilibres du Bilan (FRNG / BFR / Trésorerie)
        </button>
        <button
          onClick={() => setOngletActif("RATIOS")}
          className={`pb-3 transition ${
            ongletActif === "RATIOS"
              ? "border-b-2 border-emerald-400 text-emerald-400"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Ratios Clés &amp; Analyse Bancaire
        </button>
        <button
          onClick={() => setOngletActif("CONSEIL")}
          className={`pb-3 transition ${
            ongletActif === "CONSEIL"
              ? "border-b-2 border-emerald-400 text-emerald-400"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Recommandations Stratégiques du Conseil
        </button>
      </div>

      {/* Contenu Imprimable & Consultable */}
      <div className="space-y-8">
        {/* SECTION 1 : Page de Garde & Attestation */}
        {(ongletActif === "ATTESTATION" || typeof window === "undefined") && (
          <div className="p-8 md:p-12 rounded-2xl bg-slate-900 border border-slate-800 space-y-8 print:bg-white print:border-none print:p-0">
            <div className="text-center space-y-3 pb-8 border-b border-slate-800 print:border-slate-300">
              <div className="text-xs uppercase tracking-widest text-emerald-400 font-bold print:text-emerald-700">
                ORDRE NATIONAL DES EXPERTS-COMPTABLES ET COMPTABLES AGRÉÉS (ONECCA)
              </div>
              <h2 className="text-3xl font-extrabold text-white tracking-tight print:text-black">
                {client.raisonSociale}
              </h2>
              <div className="text-sm text-slate-400 print:text-slate-600">
                {client.formeJuridique} • NIF : {client.nif} • RCCM : {client.rccm}
              </div>
              <div className="inline-block px-4 py-1.5 rounded-full bg-slate-800 text-slate-300 text-xs font-semibold print:border print:border-slate-300 print:bg-slate-100 print:text-black">
                PLAQUETTE ANNUELLE DES COMPTES • EXERCICE CLOS AU 31 DÉCEMBRE {plaquette.exerciceCloture}
              </div>
            </div>

            {/* Corps de l'Attestation */}
            <div className="space-y-4 max-w-3xl mx-auto">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm uppercase tracking-wider print:text-emerald-700">
                <ShieldCheck className="w-5 h-5" /> Attestation de l&apos;Expert-Comptable (ISRE 2400)
              </div>
              <p className="text-sm text-slate-300 leading-relaxed font-serif bg-slate-950 p-6 rounded-xl border border-slate-800 text-justify print:bg-slate-50 print:text-black print:border-slate-200">
                {plaquette.texteAttestationExpertComptable}
              </p>
              <div className="pt-6 flex justify-between items-end text-xs text-slate-400 print:text-black">
                <div>
                  <div>Fait à {client.ville}, le {client.dateAttestation}</div>
                  <div className="font-bold text-white mt-1 print:text-black">{client.nomCabinetExpert}</div>
                </div>
                <div className="text-right space-y-1">
                  <div className="font-bold text-white print:text-black">{client.nomExpertSignataire}</div>
                  <div className="italic text-slate-400 print:text-slate-600">{client.numeroOrdreExpert}</div>
                  <div className="h-14 w-32 ml-auto border border-dashed border-slate-700 rounded flex items-center justify-center text-[10px] text-slate-500 uppercase print:border-slate-400">
                    Cachet &amp; Signature
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 2 : Soldes Intermédiaires de Gestion (SIG) */}
        {ongletActif === "SIG" && (
          <div className="p-6 md:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              Évolution Triennale des Soldes Intermédiaires de Gestion (SYSCOHADA)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase border-b border-slate-800 font-mono">
                  <tr>
                    <th className="py-3 px-4 font-sans">Rubrique SYSCOHADA</th>
                    {client.historique3Ans.map((h) => (
                      <th key={h.annee} className="py-3 px-4 text-right">
                        Exercice {h.annee}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right text-emerald-400">Évol. N/N-1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 font-mono">
                  <tr className="font-semibold text-white bg-slate-800/20">
                    <td className="py-2.5 px-4 font-sans">Chiffre d&apos;Affaires Net</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2.5 px-4 text-right">
                        {h.chiffreAffairesXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right text-emerald-400">
                      +{plaquette.evolutionCA_N_vs_NMoins1_Pct}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-sans text-slate-400">Marge Brute sur Matières/Marchandises</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2 px-4 text-right">
                        {h.margeBruteXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-slate-400">-</td>
                  </tr>
                  <tr className="font-semibold text-blue-300">
                    <td className="py-2.5 px-4 font-sans">Valeur Ajoutée (Richesse créée)</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2.5 px-4 text-right">
                        {h.valeurAjouteeXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right text-blue-400">-</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-sans text-slate-400">Charges de Personnel</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2 px-4 text-right">
                        {h.chargesPersonnelXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-slate-400">-</td>
                  </tr>
                  <tr className="font-bold text-emerald-400 bg-emerald-500/10">
                    <td className="py-3 px-4 font-sans">Excédent Brut d&apos;Exploitation (EBE)</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-3 px-4 text-right">
                        {h.excedentBrutExploitationEBE_XOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-right text-emerald-400">
                      {r.margeEbePct}% CA
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-sans text-slate-400">Résultat d&apos;Exploitation (REX)</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2 px-4 text-right">
                        {h.resultatExploitationXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2 px-4 text-right text-slate-400">-</td>
                  </tr>
                  <tr className="font-bold text-white bg-slate-800/40">
                    <td className="py-3 px-4 font-sans">Résultat Net de l&apos;Exercice</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-3 px-4 text-right text-emerald-400">
                        {h.resultatNetXOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-right text-emerald-400">
                      +{plaquette.evolutionResultatNet_Pct}%
                    </td>
                  </tr>
                  <tr className="font-semibold text-purple-300">
                    <td className="py-2.5 px-4 font-sans">Capacité d&apos;Autofinancement (CAF)</td>
                    {client.historique3Ans.map((h) => (
                      <td key={h.annee} className="py-2.5 px-4 text-right">
                        {h.capaciteAutofinancementCAF_XOF.toLocaleString("fr-FR")}
                      </td>
                    ))}
                    <td className="py-2.5 px-4 text-right text-purple-400">-</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 3 : Équilibres du Bilan (FRNG / BFR / TN) */}
        {ongletActif === "BILAN" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Scale className="w-5 h-5 text-blue-400" /> Structure de l&apos;Actif (Emplois)
              </h3>
              <div className="divide-y divide-slate-800 text-xs font-mono">
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Actif Immobilisé Net :</span>
                  <span className="font-bold text-white">
                    {client.bilanActuel.actifImmobiliseNetXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Stocks &amp; En-cours :</span>
                  <span className="text-slate-300">
                    {client.bilanActuel.stocksNetXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Créances Clients &amp; Assimilées :</span>
                  <span className="text-slate-300">
                    {client.bilanActuel.creancesClientsNetXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Disponibilités &amp; Banques (Trésorerie Actif) :</span>
                  <span className="text-emerald-400 font-bold">
                    {client.bilanActuel.tresorerieActifXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-3 flex justify-between bg-slate-950 px-3 rounded-lg font-bold text-white">
                  <span className="font-sans">TOTAL ACTIF BILAN :</span>
                  <span>{client.bilanActuel.totalActifXOF.toLocaleString("fr-FR")} XOF</span>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <Building className="w-5 h-5 text-emerald-400" /> Structure du Passif (Ressources)
              </h3>
              <div className="divide-y divide-slate-800 text-xs font-mono">
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Capitaux Propres &amp; Réserves :</span>
                  <span className="font-bold text-emerald-400">
                    {client.bilanActuel.capitauxPropresXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Dettes Financières Stables (&gt; 1 an) :</span>
                  <span className="text-slate-300">
                    {client.bilanActuel.dettesFinancieresStablesXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Dettes Fournisseurs d&apos;Exploitation :</span>
                  <span className="text-slate-300">
                    {client.bilanActuel.dettesFournisseursXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Dettes Fiscales &amp; Sociales :</span>
                  <span className="text-slate-300">
                    {client.bilanActuel.dettesFiscalesSocialesXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="font-sans text-slate-300">Découverts &amp; Crédits de Trésorerie :</span>
                  <span className="text-rose-400 font-bold">
                    {client.bilanActuel.tresoreriePassifXOF.toLocaleString("fr-FR")} XOF
                  </span>
                </div>
                <div className="py-3 flex justify-between bg-slate-950 px-3 rounded-lg font-bold text-white">
                  <span className="font-sans">TOTAL PASSIF BILAN :</span>
                  <span>{client.bilanActuel.totalPassifXOF.toLocaleString("fr-FR")} XOF</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 4 : Ratios Clés */}
        {ongletActif === "RATIOS" && (
          <div className="p-6 md:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              Batterie des Ratios Financiers &amp; Solvabilité Bancaire
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Fonds de Roulement Net Global (FRNG)</div>
                <div className="text-xl font-bold text-white font-mono">
                  {r.frngXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-emerald-400">Excédent de capitaux stables</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Besoin en Fonds de Roulement (BFR)</div>
                <div className="text-xl font-bold text-white font-mono">
                  {r.bfrXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-slate-400">{r.bfrEnJoursDeCA} jours de chiffre d&apos;affaires</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Trésorerie Nette Réelle (FRNG - BFR)</div>
                <div className="text-xl font-bold text-emerald-400 font-mono">
                  {r.tresorerieNetteXOF.toLocaleString("fr-FR")} XOF
                </div>
                <div className="text-[11px] text-emerald-400">Position nette de liquidité</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Délai Crédit Clients (DSO)</div>
                <div className="text-xl font-bold text-blue-400 font-mono">
                  {r.rotationClientsJours} jours
                </div>
                <div className="text-[11px] text-slate-400">Délai d&apos;encaissement moyen</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Délai Fournisseurs (DPO)</div>
                <div className="text-xl font-bold text-purple-400 font-mono">
                  {r.rotationFournisseursJours} jours
                </div>
                <div className="text-[11px] text-slate-400">Délai de règlement d&apos;achats</div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <div className="text-slate-400 font-semibold">Capacité de Remboursement Bancaire</div>
                <div className="text-xl font-bold text-amber-400 font-mono">
                  {r.capaciteRemboursementAnnees} ans
                </div>
                <div className="text-[11px] text-slate-400">Dette financière / EBE (Norme &lt; 3 ans)</div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION 5 : Recommandations Stratégiques */}
        {ongletActif === "CONSEIL" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                Points Forts Relevés par l&apos;Expert-Comptable
              </h3>
              <div className="space-y-3">
                {plaquette.pointsFortsManageriaux.map((pf, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{pf}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                Axes d&apos;Amélioration &amp; Points de Vigilance Managériaux
              </h3>
              <div className="space-y-3">
                {plaquette.axesAmeliorationVigilance.map((av, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{av}</span>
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
