"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Copy, Plus, Smartphone, Check } from "lucide-react";
import {
  analyserPortefeuilleFactures,
  type FactureImpayée,
  type RésultatCockpitRecouvrement,
} from "@/lib/ohada/cockpit-recouvrement";

const DEMO_FACTURES: FactureImpayée[] = [
  {
    numéroFacture: "FAC-2026-104",
    clientNom: "SAHEL DISTRIBUTION SA",
    clientTéléphone: "+221771234567",
    clientEmail: "finance@saheldist.sn",
    montantTTCXOF: 6_500_000,
    montantPayéXOF: 1_500_000,
    dateÉchéance: "2026-07-15",
    dateAujourdhui: "2026-11-26",
  },
  {
    numéroFacture: "FAC-2026-138",
    clientNom: "GROUPE ATLANTIQUE CI",
    clientTéléphone: "+2250708091011",
    clientEmail: "compta@atlantique.ci",
    montantTTCXOF: 4_200_000,
    montantPayéXOF: 0,
    dateÉchéance: "2026-09-20",
    dateAujourdhui: "2026-11-26",
  },
  {
    numéroFacture: "FAC-2026-152",
    clientNom: "ATELIER TERANGA SARL",
    clientTéléphone: "+221782223344",
    clientEmail: "direction@teranga.sn",
    montantTTCXOF: 2_800_000,
    montantPayéXOF: 2_000_000,
    dateÉchéance: "2026-11-05",
    dateAujourdhui: "2026-11-26",
  },
];

export default function CockpitRecouvrementPage() {
  const [factures, setFactures] = useState<FactureImpayée[]>(DEMO_FACTURES);
  const [resultat, setResultat] = useState<RésultatCockpitRecouvrement>(() =>
    analyserPortefeuilleFactures(DEMO_FACTURES)
  );
  const [nouvelle, setNouvelle] = useState({
    numéroFacture: "FAC-2026-160",
    clientNom: "",
    montantTTCXOF: 1_500_000,
    montantPayéXOF: 0,
    dateÉchéance: "2026-10-01",
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sourceDonnees, setSourceDonnees] = useState<"DEMO" | "PRISMA">("DEMO");

  const chargerFacturesReelles = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/recouvrement");
      if (res.ok) {
        const data = await res.json();
        if (data.factures && data.factures.length > 0) {
          setFactures(data.factures);
          setResultat(data.resultat);
          setSourceDonnees("PRISMA");
        }
      }
    } catch {
      // Garde les données actuelles si erreur
    } finally {
      setLoading(false);
    }
  };

  const actualiserAnalyse = async (liste: FactureImpayée[]) => {
    setLoading(true);
    try {
      const res = await fetch("/api/accompagnement/recouvrement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factures: liste }),
      });
      if (!res.ok) throw new Error("API indisponible");
      setResultat((await res.json()) as RésultatCockpitRecouvrement);
    } catch {
      setResultat(analyserPortefeuilleFactures(liste));
    } finally {
      setLoading(false);
    }
  };

  const ajouterFacture = async () => {
    if (!nouvelle.clientNom.trim()) return;
    const item: FactureImpayée = {
      ...nouvelle,
      dateAujourdhui: "2026-11-26",
    };
    const next = [item, ...factures];
    setFactures(next);
    setNouvelle({ ...nouvelle, clientNom: "", numéroFacture: `FAC-2026-${160 + next.length}` });
    await actualiserAnalyse(next);
  };

  const copierLien = (num: string, url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedId(num);
    setTimeout(() => setCopiedId(null), 1500);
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
            <span className="px-3 py-1 text-xs font-semibold rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
              TRÉSORERIE &amp; MOBILE MONEY (WAVE / ORANGE MONEY)
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Cockpit Recouvrement &amp; Lettrage Mobile Money
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Relances graduées WhatsApp / Email, liens de paiement Wave instantanés et écritures de lettrage / reclassement 416
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={chargerFacturesReelles}
            disabled={loading}
            className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            {loading ? "Chargement..." : "⚡ Charger factures cabinet"}
          </button>
          <button
            type="button"
            onClick={() => actualiserAnalyse(factures)}
            disabled={loading}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            {loading ? "Actualisation..." : "Recalculer"}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Total impayé restant</div>
          <div className="text-2xl font-bold font-mono text-rose-400 mt-1">
            {resultat.totalImpayéXOF.toLocaleString("fr-FR")} XOF
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">DSO moyen (retard)</div>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {resultat.dsoMoyen} jours
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Taux de recouvrement</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {resultat.tauxRecouvrement} %
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">Dossiers en contentieux (&gt;90j)</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">
            {resultat.scénarios.filter((s) => s.statutRelance === "CONTENTIEUX").length}
          </div>
        </div>
      </div>

      {/* Alertes trésorerie */}
      {resultat.alertesTrésorerie.length > 0 && (
        <div className="space-y-2">
          {resultat.alertesTrésorerie.map((al, i) => (
            <div
              key={i}
              className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{al}</span>
            </div>
          ))}
        </div>
      )}

      {/* Ajout rapide facture */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-400 mb-1">N° Facture</label>
          <input
            type="text"
            value={nouvelle.numéroFacture}
            onChange={(e) => setNouvelle({ ...nouvelle, numéroFacture: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs text-slate-400 mb-1">Client</label>
          <input
            type="text"
            placeholder="Nom de l'entreprise"
            value={nouvelle.clientNom}
            onChange={(e) => setNouvelle({ ...nouvelle, clientNom: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Montant TTC (XOF)</label>
          <input
            type="number"
            value={nouvelle.montantTTCXOF}
            onChange={(e) =>
              setNouvelle({ ...nouvelle, montantTTCXOF: Number(e.target.value) || 0 })
            }
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Échéance</label>
          <input
            type="date"
            value={nouvelle.dateÉchéance}
            onChange={(e) => setNouvelle({ ...nouvelle, dateÉchéance: e.target.value })}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
          />
        </div>
        <button
          type="button"
          onClick={ajouterFacture}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Ajouter
        </button>
      </div>

      {/* Scénarios de relance */}
      <div className="space-y-4">
        {resultat.scénarios.map((sc) => (
          <div
            key={sc.facture.numéroFacture}
            className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      sc.priorité === 1
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                        : sc.priorité === 2
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    PRIORITÉ {sc.priorité} • {sc.statutRelance}
                  </span>
                  <span className="text-xs font-mono text-cyan-400">
                    {sc.facture.numéroFacture}
                  </span>
                </div>
                <h3 className="text-base font-bold text-white mt-1">{sc.facture.clientNom}</h3>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">
                  Retard : <span className="text-amber-400 font-mono">{sc.joursDeRetard} jours</span>
                </div>
                <div className="text-lg font-bold font-mono text-white">
                  Reste : {sc.montantRestantXOF.toLocaleString("fr-FR")} XOF
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between text-emerald-400 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5" /> Message WhatsApp / SMS
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copierLien(sc.facture.numéroFacture, sc.lienPaiementMobileMoney)
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300"
                  >
                    {copiedId === sc.facture.numéroFacture ? (
                      <>
                        <Check className="w-3 h-3" /> Lien copié
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copier lien Wave
                      </>
                    )}
                  </button>
                </div>
                <p className="text-slate-300">{sc.messageMobile}</p>
              </div>

              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="text-cyan-400 font-semibold">OD Lettrage / Reclassement SYSCOHADA</div>
                {sc.odLettrageComptable.map((od, idx) => (
                  <div key={idx} className="flex justify-between font-mono text-[11px] text-slate-300">
                    <span>
                      {od.compte} — {od.libellé}
                    </span>
                    <span>
                      {od.débitXOF > 0
                        ? `D: ${od.débitXOF.toLocaleString("fr-FR")}`
                        : `C: ${od.créditXOF.toLocaleString("fr-FR")}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
