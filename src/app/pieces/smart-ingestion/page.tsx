"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileText,
  UploadCloud,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  Eye,
  Send,
  Zap,
} from "lucide-react";
import {
  analyserPieceJustificative,
  calculerSyntheseBatch,
  type PieceJustificativeBrute,
  type AnalysePieceResultat,
} from "@/lib/ohada/smart-ingestion-pieces";

const PIECES_DEMO: PieceJustificativeBrute[] = [
  {
    id: "pc-01",
    source: "WHATSAPP",
    nomFichier: "recu_total_station.jpg",
    tailleKo: 412,
    dateReception: "2025-05-18T10:14:00Z",
    expediteurTelephone: "+221 77 123 45 67",
    texteOcrDetecte: "TOTALENERGIES Station Almadies NIF: 001294829 Super Carburant 45000 FCFA Total: 45000",
  },
  {
    id: "pc-02",
    source: "WHATSAPP",
    nomFichier: "orange_fibre_pro.pdf",
    tailleKo: 890,
    dateReception: "2025-05-18T09:45:00Z",
    expediteurTelephone: "+225 07 88 99 00",
    texteOcrDetecte: "ORANGE CI NIF: 998877665 Facture Internet Fibre Entreprise Total: 59000 FCFA",
  },
  {
    id: "pc-03",
    source: "SCAN_PORTAIL",
    nomFichier: "quittance_senelec.pdf",
    tailleKo: 1100,
    dateReception: "2025-05-17T16:20:00Z",
    texteOcrDetecte: "SENELEC Electricite Moyenne Tension NIF: 112233445 Total a payer: 350000 FCFA",
  },
  {
    id: "pc-04",
    source: "WHATSAPP",
    nomFichier: "wave_paiement_fournisseur.png",
    tailleKo: 230,
    dateReception: "2025-05-17T14:02:00Z",
    expediteurTelephone: "+221 78 555 44 33",
    texteOcrDetecte: "WAVE Transfert effectue a Quincaillerie Moderne Total: 125000 FCFA Frais 1250 FCFA",
  },
];

export default function SmartIngestionPage() {
  const [pieces, setPieces] = useState<PieceJustificativeBrute[]>(PIECES_DEMO);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>("pc-01");
  const [texteSimule, setTexteSimule] = useState("");
  const [nomFichierSimule, setNomFichierSimule] = useState("");
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const analyses = pieces.map(analyserPieceJustificative);
  const synthese = calculerSyntheseBatch(analyses);
  const pieceActive = analyses.find((p) => p.id === selectedPieceId) || analyses[0];

  const handleAjouterPiece = (e: React.FormEvent) => {
    e.preventDefault();
    if (!texteSimule.trim()) return;

    const nouvellePiece: PieceJustificativeBrute = {
      id: `pc-${Date.now().toString().slice(-4)}`,
      source: "WHATSAPP",
      nomFichier: nomFichierSimule.trim() || "piece_recue_whatsapp.jpg",
      tailleKo: Math.max(1, Math.ceil(texteSimule.length / 1024)),
      dateReception: new Date().toISOString(),
      expediteurTelephone: "+221 77 999 88 77",
      texteOcrDetecte: texteSimule,
    };

    setPieces([nouvellePiece, ...pieces]);
    setSelectedPieceId(nouvellePiece.id);
    setTexteSimule("");
    setNomFichierSimule("");
    setValidationMessage("Nouvelle pièce ingérée et analysée avec succès par l'agent OCR !");
    setTimeout(() => setValidationMessage(null), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      <div className="max-w-7xl mx-auto mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-[#78350F]">
        <b>Simulateur.</b> Cet écran montre les règles d&apos;analyse sur un texte saisi à la main. Pour traiter de vraies pièces (photo, PDF, WhatsApp), utilisez <a href="/scan" className="font-semibold underline">Numériser une pièce</a> ou le portail client.
      </div>
      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles size={12} />
                IA Agentique & Zero-Touch
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                SYSCOHADA & UEMOA
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Collecte des pièces (e-mail, WhatsApp, dépôt)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pipeline de numérisation temps réel, extraction OCR certifiée et génération automatique des écritures.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition"
            >
              ← Retour au Cockpit
            </Link>
          </div>
        </div>
      </div>

      {validationMessage && (
        <div className="max-w-7xl mx-auto mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 shadow-sm text-sm">
          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{validationMessage}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Taux d'automatisation</span>
            <Zap size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{synthese.tauxAutomatisationPourcent}%</div>
          <div className="text-xs text-slate-500 mt-1">{synthese.piecesConformes} / {synthese.totalPieces} pièces prêtes à valider</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Montant TTC</span>
            <FileText size={18} className="text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{synthese.totalMontantTTC.toLocaleString("fr-FR")} XOF</div>
          <div className="text-xs text-slate-500 mt-1">{synthese.totalPieces} pièces comptabilisées</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">TVA Récupérable (4452)</span>
            <ShieldCheck size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">+{synthese.totalTvaRecuperable.toLocaleString("fr-FR")} XOF</div>
          <div className="text-xs text-slate-500 mt-1">Conformité directives UEMOA</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Vigilance & Alertes</span>
            <AlertTriangle size={18} className="text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">{synthese.piecesAVerifier + synthese.piecesAnomalie}</div>
          <div className="text-xs text-slate-500 mt-1">NIF manquant ou TVA exclue</div>
        </div>
      </div>

      {/* Main Layout: Pipeline Feed + Active Inspection */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Feed & Upload Simulator */}
        <div className="lg:col-span-5 space-y-6">
          {/* WhatsApp Simulator Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-3 text-slate-900 font-bold text-sm">
              <Smartphone size={16} className="text-emerald-600" />
              <span>Simulateur d'Ingestion Directe (WhatsApp Bot / Scan)</span>
            </div>
            <form onSubmit={handleAjouterPiece} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nom du document ou pièce
                </label>
                <input
                  type="text"
                  value={nomFichierSimule}
                  onChange={(e) => setNomFichierSimule(e.target.value)}
                  placeholder="ex: recu_carburant_station.jpg"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Texte détecté par l'OCR (ou message WhatsApp)
                </label>
                <textarea
                  rows={3}
                  value={texteSimule}
                  onChange={(e) => setTexteSimule(e.target.value)}
                  placeholder="ex: TotalEnergies Station Almadies NIF 001294829 Carburant 30000 FCFA"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                  required
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition"
              >
                <Send size={14} />
                Ingérer & Analyser la Pièce
              </button>
            </form>
          </div>

          {/* Feed List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pièces Récentes ({pieces.length})
              </h2>
              <span className="text-xs text-emerald-600 font-medium">Flux continu actif</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {analyses.map((p) => {
                const isSelected = p.id === pieceActive?.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPieceId(p.id)}
                    className={`p-4 cursor-pointer transition flex items-start justify-between gap-3 ${
                      isSelected ? "bg-emerald-50/70 border-l-4 border-emerald-600" : "hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{p.fournisseur}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            p.statutConformite === "CONFORME"
                              ? "bg-emerald-100 text-emerald-800"
                              : p.statutConformite === "A_VERIFIER"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {p.statutConformite}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>{p.numeroPiece}</span>
                        <span>•</span>
                        <span>{p.source}</span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-900">
                        {p.montantTTC.toLocaleString("fr-FR")} XOF
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Confiance {p.scoreConfianceOcr}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Active Inspection & SYSCOHADA Entry */}
        {pieceActive && (
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                    Détail Pièce Justificative
                  </span>
                  <h3 className="text-lg font-bold text-slate-900">{pieceActive.fournisseur}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Réf : {pieceActive.numeroPiece} • Reçue le {pieceActive.datePiece}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-extrabold text-slate-900">
                    {pieceActive.montantTTC.toLocaleString("fr-FR")} XOF
                  </div>
                  <span className="text-xs text-slate-500 font-medium">
                    Mode : {pieceActive.modeReglementEstime}
                  </span>
                </div>
              </div>

              {/* Badges & Alertes */}
              {pieceActive.alertesFiscales.length > 0 && (
                <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
                  {pieceActive.alertesFiscales.map((a, i) => (
                    <div key={i} className="text-xs text-amber-800 flex items-center gap-2">
                      <AlertTriangle size={14} className="text-amber-600 flex-shrink-0" />
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Fiscal Breakdown Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400">Montant HT</span>
                  <div className="text-sm font-bold text-slate-800">{pieceActive.montantHT.toLocaleString("fr-FR")} XOF</div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400">TVA (18%)</span>
                  <div className="text-sm font-bold text-slate-800">
                    {pieceActive.tvaDeductible ? `${pieceActive.montantTVA.toLocaleString("fr-FR")} XOF` : "0 (Exclue)"}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400">NIF Détecté</span>
                  <div className="text-sm font-bold text-slate-800">{pieceActive.nifRccmDetecte || "Non renseigné"}</div>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-slate-400">Compte Charge</span>
                  <div className="text-sm font-bold text-emerald-700">{pieceActive.compteChargeSuggere}</div>
                </div>
              </div>

              {/* Écriture Comptable SYSCOHADA Proposée */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Proposition d'Écriture SYSCOHADA Révisé
                  </h4>
                  <span className="text-[11px] text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                    Équilibre Garanti (Débit = Crédit)
                  </span>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 text-slate-600 font-semibold uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Compte</th>
                        <th className="py-2.5 px-3">Intitulé</th>
                        <th className="py-2.5 px-3 text-right">Débit</th>
                        <th className="py-2.5 px-3 text-right">Crédit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pieceActive.ecritureProposee.map((ligne, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{ligne.compte}</td>
                          <td className="py-2.5 px-3 text-slate-700">{ligne.libelleCompte}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                            {ligne.debit > 0 ? ligne.debit.toLocaleString("fr-FR") : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                            {ligne.credit > 0 ? ligne.credit.toLocaleString("fr-FR") : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setValidationMessage(`Pièce ${pieceActive.numeroPiece} comptabilisée avec succès dans le Journal des Achats !`);
                    setTimeout(() => setValidationMessage(null), 4000);
                  }}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-sm transition"
                >
                  <CheckCircle2 size={15} />
                  Valider et Intégrer au Grand Livre
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
