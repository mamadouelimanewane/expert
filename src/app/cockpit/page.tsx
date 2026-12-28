"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  TrendingUp,
  Receipt,
  Building,
  ShieldCheck,
  FileSpreadsheet,
  Users,
  Briefcase,
  Layers,
  Sparkles,
  ArrowUpRight,
  Clock,
  Smartphone,
  Landmark,
} from "lucide-react";
import {
  calculerSyntheseCockpit,
  type DonneesCockpitClientInput,
  type SyntheseCockpitClient,
} from "@/lib/ohada/cockpit-client-360";

const DONNEES_INITIALES: DonneesCockpitClientInput = {
  raisonSociale: "SOCIÉTÉ AGRO-INDUSTRIELLE DU GOLFE",
  formeJuridique: "SA avec Conseil",
  pays: "Côte d'Ivoire",
  drapeau: "🇨🇮",
  devise: "XOF",
  regimeFiscal: "Régime Réel Normal",
  soldeBanqueXOF: 35_000_000,
  soldeCaisseXOF: 5_000_000,
  soldeMobileMoneyXOF: 8_000_000,
  chiffreAffairesMoisXOF: 45_000_000,
  chiffreAffairesMoisPrecedentXOF: 40_000_000,
  creancesClientsTotalXOF: 50_000_000,
  creancesClientsEnRetardXOF: 12_000_000,
  dettesFournisseursTotalXOF: 30_000_000,
  dettesFournisseursEchuesXOF: 5_000_000,
  nombreEcrituresEnAttente471: 4,
  rapprochementBancaireAJour: false,
  dateClotureExercice: "2024-12-31",
  dateDuJour: "2025-05-10",
};

export default function CockpitSimplifiePage() {
  const [synthese, setSynthese] = useState<SyntheseCockpitClient>(() =>
    calculerSyntheseCockpit(DONNEES_INITIALES)
  );

  const client = synthese.client;

  return (
    <div className="space-y-8 animate-fade-in max-w-7xl mx-auto">
      {/* 1. En-tête Chaleureux & Météo de Santé (Pennylane Style) */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl">{client.drapeau}</span>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              ESPACE DE TRAVAIL UNIFIÉ
            </span>
            <span className="text-xs text-slate-500">•</span>
            <span className="text-xs text-slate-400 font-medium">
              {client.pays} ({client.devise})
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Bonjour, voici la situation de <span className="text-emerald-400">{client.raisonSociale}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {client.formeJuridique} • {client.regimeFiscal} • Clôture au {client.dateClotureExercice}
          </p>
        </div>

        {/* Badge Météo Global */}
        <div className="flex items-center gap-3">
          <div
            className={`px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-bold border ${
              synthese.meteoConformite === "AU_VERT"
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : synthese.meteoConformite === "VIGILANCE"
                ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                : "bg-rose-500/10 text-rose-400 border-rose-500/30"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-current animate-pulse" />
            <span>
              {synthese.meteoConformite === "AU_VERT"
                ? "Situation financière saine"
                : synthese.meteoConformite === "VIGILANCE"
                ? "Points de vigilance identifiés"
                : "Action urgente requise"}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Les 4 Métriques Clés Absolues (Ramp / Mercury Style) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* A. Trésorerie Disponible */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold uppercase tracking-wider">
            <span>Trésorerie Disponible</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {synthese.tresorerieGlobaleDisponibleXOF.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-400">{client.devise}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
              <span>Banque : {Math.round(client.soldeBanqueXOF).toLocaleString("fr-FR")} FCFA</span>
              <span>•</span>
              <span className="text-emerald-400 flex items-center gap-1">
                <Smartphone className="w-3 h-3" /> MoMo : {Math.round(client.soldeMobileMoneyXOF).toLocaleString("fr-FR")} FCFA
              </span>
            </div>
          </div>
          <Link
            href="/comptabilite/rapprochement-bancaire"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 pt-1"
          >
            Rapprocher les flux <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* B. Chiffre d'Affaires du Mois */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold uppercase tracking-wider">
            <span>Chiffre d&apos;Affaires du Mois</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {client.chiffreAffairesMoisXOF.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-400">{client.devise}</span>
            </div>
            <div className="text-[11px] text-emerald-400 mt-1 font-semibold flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5" />
              +{synthese.evolutionCAMensuelPct}% vs mois précédent
            </div>
          </div>
          <Link
            href="/reporting/mensuel"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 pt-1"
          >
            Voir le reporting <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* C. Factures Clients à Encaisser */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold uppercase tracking-wider">
            <span>Factures Clients à Encaisser</span>
            <Receipt className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {client.creancesClientsTotalXOF.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-400">{client.devise}</span>
            </div>
            <div className="text-[11px] text-amber-400 mt-1 font-medium">
              dont {Math.round(client.creancesClientsEnRetardXOF).toLocaleString("fr-FR")} FCFA en retard ({synthese.tauxCreancesEnRetardPct}%)
            </div>
          </div>
          <Link
            href="/accompagnement/recouvrement"
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 pt-1"
          >
            Relancer les clients <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* D. Dettes Fournisseurs à Régler */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 relative overflow-hidden group hover:border-slate-700 transition">
          <div className="flex items-center justify-between text-xs text-slate-400 font-semibold uppercase tracking-wider">
            <span>Dettes Fournisseurs</span>
            <Landmark className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-black text-white font-mono">
              {client.dettesFournisseursTotalXOF.toLocaleString("fr-FR")} <span className="text-xs font-normal text-slate-400">{client.devise}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              dont {Math.round(client.dettesFournisseursEchuesXOF).toLocaleString("fr-FR")} FCFA échus à payer
            </div>
          </div>
          <Link
            href="/fintech/payments"
            className="inline-flex items-center gap-1 text-xs font-semibold text-purple-400 hover:text-purple-300 pt-1"
          >
            Ordonnancer les paiements <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 3. Deuxième Ligne : Actions Prioritaires & Échéancier Fiscal (Pennylane Style) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Actions Prioritaires "À Faire Aujourd'hui" (2 colonnes) */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" /> Actions Requises sur ce Dossier
            </h2>
            <span className="text-xs text-slate-400">
              {synthese.actionsPrioritairesAFaire.length} tâche(s) en attente
            </span>
          </div>

          <div className="space-y-3">
            {synthese.actionsPrioritairesAFaire.map((act) => (
              <div
                key={act.id}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        act.priorite === "HAUTE"
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                          : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                      }`}
                    >
                      {act.priorite}
                    </span>
                    <span className="text-sm font-bold text-white">{act.titre}</span>
                  </div>
                  <p className="text-xs text-slate-400">{act.description}</p>
                </div>
                <Link
                  href={act.urlRedirection}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0 transition"
                >
                  <span>{act.texteBouton}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Échéances Fiscales & Sociales Imminentes (1 colonne) */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-400" /> Échéances du Mois (le 15)
            </h2>
            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
              UEMOA
            </span>
          </div>

          <div className="space-y-3">
            {synthese.echeancesImminentes.map((ech) => (
              <Link
                key={ech.id}
                href={ech.urlAction}
                className="block p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/40 transition group"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-white group-hover:text-emerald-400 transition">
                    {ech.intitule}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400 font-bold">
                    J-{ech.joursRestants}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Date limite : {ech.dateEcheance}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      ech.statut === "URGENT_MOINS_3J"
                        ? "text-rose-400 bg-rose-500/10"
                        : "text-amber-400 bg-amber-500/10"
                    }`}
                  >
                    {ech.statut === "URGENT_MOINS_3J" ? "Urgent" : "À télédéclarer"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Les 5 Piliers Opérationnels Universels (Raccourcis Directs) */}
      <div className="space-y-3 pt-2">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" /> Accès Direct aux 5 Piliers Opérationnels
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Link
            href="/comptabilite/production"
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/60 transition group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              1
            </div>
            <div className="text-sm font-bold text-white group-hover:text-emerald-400 transition">
              Comptabilité &amp; Liasse
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              Saisie, Clôtures, SYSCOHADA &amp; Plaquette
            </div>
          </Link>

          <Link
            href="/fiscalite"
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-blue-500/50 hover:bg-slate-800/60 transition group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold">
              2
            </div>
            <div className="text-sm font-bold text-white group-hover:text-blue-400 transition">
              Fiscalité &amp; Taxes
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              TVA, Prorata, Déclarations &amp; FEC
            </div>
          </Link>

          <Link
            href="/audit"
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-purple-500/50 hover:bg-slate-800/60 transition group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
              3
            </div>
            <div className="text-sm font-bold text-white group-hover:text-purple-400 transition">
              Audit &amp; CAC
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              Dossier ISA 230, Forensique &amp; Art. 664
            </div>
          </Link>

          <Link
            href="/payroll"
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/60 transition group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
              4
            </div>
            <div className="text-sm font-bold text-white group-hover:text-amber-400 transition">
              Social &amp; Paie
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              Bulletins, CNPS, Retraite IFC Note 16
            </div>
          </Link>

          <Link
            href="/accompagnement"
            className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/60 transition group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              5
            </div>
            <div className="text-sm font-bold text-white group-hover:text-emerald-400 transition">
              Conseil &amp; Financement
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
              Dossier Crédit BCEAO &amp; Marchés Publics
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
