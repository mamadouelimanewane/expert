"use client";

import { useState } from "react";
import Link from "next/link";
import {
  FileText,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Printer,
  Download,
  Building,
  Hash,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import {
  certifierFactureDGI,
  type FactureSourcePourCertification,
  type PaysFacturationCertifiee,
} from "@/lib/ohada/facturation-electronique-certifiee";

const FACTURE_MODELE: FactureSourcePourCertification = {
  id: "fac-cert-01",
  numeroFacture: "FAC-2025-0089",
  dateEmission: "2025-05-22",
  pays: "COTE_IVOIRE_FEDF",
  emetteur: {
    raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE SA",
    nifOuNinea: "CI-0102030405-A",
    rccm: "CI-ABJ-2018-B-14520",
    adresse: "Zone Industrielle de Yopougon, Abidjan",
    telephone: "+225 27 21 00 11 22",
    nimMachineMecef: "MCF-01-SN-8849",
  },
  client: {
    raisonSociale: "COMPTOIR GÉNÉRAL D'IMPORTATION",
    nifOuNinea: "CI-0908070605-B",
    telephone: "+225 07 44 55 66 77",
    adresse: "Boulevard de Marseille, Treichville",
    estEntrepriseAssujettie: true,
  },
  lignes: [
    {
      designation: "Farine enrichie de blé local - Lot 450 sacs",
      quantite: 450,
      prixUnitaireHTXOF: 22_000,
      tauxTVA: 0.18,
      groupeTaxation: "A_STANDARD",
      montantTotalHTXOF: 9_900_000,
      montantTVAXOF: 1_782_000,
      montantTotalTTCXOF: 11_682_000,
    },
    {
      designation: "Frais de transport & déchargement sécurisé",
      quantite: 1,
      prixUnitaireHTXOF: 450_000,
      tauxTVA: 0.18,
      groupeTaxation: "A_STANDARD",
      montantTotalHTXOF: 450_000,
      montantTVAXOF: 81_000,
      montantTotalTTCXOF: 531_000,
    },
  ],
};

export default function FacturationElectroniquePage() {
  const [facture, setFacture] = useState<FactureSourcePourCertification>(FACTURE_MODELE);
  const [notification, setNotification] = useState<string | null>(null);

  const certif = certifierFactureDGI(facture);

  const handleChangerPays = (pays: PaysFacturationCertifiee) => {
    setFacture({ ...facture, pays });
    setNotification(`Norme fiscale basculée vers : ${pays.replace(/_/g, " ")}`);
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 md:p-8">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <QrCode size={12} />
                Certification DGI Régionale
              </span>
              <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                Bénin (e-MECeF) • CI (F-eDF) • Sénégal
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Facturation Électronique Normalisée & Certifiée
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Génération du Code Unique Fiscale (CUF/NIM), horodatage cryptographique et QR Code d'inviolabilité DGI.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2.5 px-4 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-sm transition"
            >
              <Printer size={14} />
              Imprimer Facture Normalisée
            </button>
            <Link
              href="/cockpit"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-3 py-2 rounded-lg shadow-sm transition"
            >
              ← Cockpit
            </Link>
          </div>
        </div>
      </div>

      {notification && (
        <div className="max-w-6xl mx-auto mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 shadow-sm text-sm">
          <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Country Switcher */}
      <div className="max-w-6xl mx-auto mb-8 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleChangerPays("COTE_IVOIRE_FEDF")}
          className={`flex-1 min-w-[200px] py-3 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
            facture.pays === "COTE_IVOIRE_FEDF"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <span>🇨🇮</span>
          <span>Côte d'Ivoire (F-eDF DGI)</span>
        </button>

        <button
          type="button"
          onClick={() => handleChangerPays("BENIN_EMECEF")}
          className={`flex-1 min-w-[200px] py-3 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
            facture.pays === "BENIN_EMECEF"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <span>🇧🇯</span>
          <span>Bénin (e-MECeF DGI)</span>
        </button>

        <button
          type="button"
          onClick={() => handleChangerPays("SENEGAL_DGI")}
          className={`flex-1 min-w-[200px] py-3 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
            facture.pays === "SENEGAL_DGI"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <span>🇸🇳</span>
          <span>Sénégal (DGI e-Facture)</span>
        </button>
      </div>

      {/* High-Fidelity Tax Invoice Preview */}
      <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden p-8 md:p-12 print:p-0 print:border-none print:shadow-none">
        {/* Header of Invoice */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-8 border-b-2 border-slate-900 gap-6">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 block mb-1">
              Émetteur Assujetti
            </span>
            <h2 className="text-xl font-black text-slate-900">{facture.emetteur.raisonSociale}</h2>
            <div className="text-xs text-slate-600 mt-2 space-y-0.5">
              <p>{facture.emetteur.adresse}</p>
              <p className="font-mono">NIF / NINEA : {facture.emetteur.nifOuNinea}</p>
              <p className="font-mono">RCCM : {facture.emetteur.rccm}</p>
              <p>Tél : {facture.emetteur.telephone}</p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-xs font-extrabold uppercase tracking-widest text-slate-400 block mb-1">
              Facture Commerciale
            </span>
            <div className="text-2xl font-black text-slate-900">{facture.numeroFacture}</div>
            <div className="text-xs text-slate-500 mt-1">Date : {facture.dateEmission}</div>
            <div className="mt-3 inline-block bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full">
              ✓ Certifiée DGI Conforme
            </div>
          </div>
        </div>

        {/* Client Box */}
        <div className="my-6 p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Client / Tiers</span>
            <div className="text-sm font-bold text-slate-900">{facture.client.raisonSociale}</div>
            <div className="text-xs text-slate-500 mt-0.5 font-mono">NIF : {facture.client.nifOuNinea}</div>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-500">
            <div>{facture.client.adresse}</div>
            <div>{facture.client.telephone}</div>
          </div>
        </div>

        {/* Invoice Lines Table */}
        <div className="my-8 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-900 text-white uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-3 px-3">Désignation</th>
                <th className="py-3 px-3 text-center">Qté</th>
                <th className="py-3 px-3 text-right">Prix Unitaire HT</th>
                <th className="py-3 px-3 text-center">Taux TVA</th>
                <th className="py-3 px-3 text-right">Total HT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facture.lignes.map((l, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-3.5 px-3 font-semibold text-slate-800">{l.designation}</td>
                  <td className="py-3.5 px-3 text-center font-mono text-slate-600">{l.quantite}</td>
                  <td className="py-3.5 px-3 text-right font-mono text-slate-600">
                    {l.prixUnitaireHTXOF.toLocaleString("fr-FR")} F
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <span className="bg-slate-100 font-semibold px-2 py-0.5 rounded text-[10px]">
                      {l.tauxTVA * 100}%
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900">
                    {l.montantTotalHTXOF.toLocaleString("fr-FR")} XOF
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Official QR Code Box */}
        <div className="pt-6 border-t-2 border-slate-900 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          {/* QR Code & Cryptographic Seals */}
          <div className="md:col-span-7 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-4">
            <div className="w-24 h-24 bg-white border border-slate-300 rounded-lg p-1.5 flex-shrink-0 flex flex-col items-center justify-center">
              <QrCode size={70} className="text-slate-900" />
            </div>

            <div className="text-[11px] text-slate-600 space-y-1">
              <div className="font-bold text-emerald-800 flex items-center gap-1">
                <ShieldCheck size={14} />
                <span>Signature Fiscale Inviolable DGI</span>
              </div>
              <p className="font-mono text-[10px] break-all text-slate-500">
                {certif.codeUniqueFactureFiscale}
              </p>
              <p className="font-mono text-[10px] text-slate-400 truncate">
                {certif.signatureCryptographiqueSHA256}
              </p>
              <a
                href={certif.urlVerificationFiscale}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-semibold text-[10px] mt-1"
              >
                <span>Vérifier sur le portail fiscal officiel</span>
                <ExternalLink size={10} />
              </a>
            </div>
          </div>

          {/* Totals Column */}
          <div className="md:col-span-5 space-y-2 text-right">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Total HT :</span>
              <span className="font-mono font-bold">{certif.totaux.totalHTXOF.toLocaleString("fr-FR")} XOF</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>TVA (18%) :</span>
              <span className="font-mono font-bold">{certif.totaux.totalTVAXOF.toLocaleString("fr-FR")} XOF</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>Net à Payer TTC :</span>
              <span className="text-emerald-700">{certif.totaux.totalTTCXOF.toLocaleString("fr-FR")} XOF</span>
            </div>
          </div>
        </div>

        {/* Legal Mentions Footer */}
        <div className="mt-8 pt-4 border-t border-slate-100 text-[10px] text-slate-400 space-y-0.5 text-center">
          {certif.mentionsFiscalesObligatoires.map((m, i) => (
            <p key={i}>{m}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
