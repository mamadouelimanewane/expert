"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Zap,
  Calculator,
  FileSpreadsheet,
  FilePieChart,
  Users,
  Briefcase,
  Smartphone,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Lock,
  Building2,
  Clock,
  ChevronRight,
  CreditCard,
  Scale,
  Award,
  Globe2,
  TrendingUp,
  Sliders,
  DollarSign,
  QrCode,
  Landmark,
  MessageCircle,
  ExternalLink,
  ChevronDown,
} from "lucide-react";

export default function WorldClassLandingPage() {
  const [dossiersCount, setDossiersCount] = useState<number>(35);
  const [activeShowcaseTab, setActiveShowcaseTab] = useState<number>(0);
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(null);

  // Calcul du ROI dynamique
  const heuresGagneesMois = Math.round(dossiersCount * 3.5);
  const economieAnnuelleXOF = (heuresGagneesMois * 12 * 8_500).toLocaleString("fr-FR");

  const toggleFaq = (idx: number) => {
    setFaqOpenIndex(faqOpenIndex === idx ? null : idx);
  };

  const showcaseTabs = [
    {
      id: "cockpit",
      label: "Cockpit 360 Client",
      icon: TrendingUp,
      title: "Pilotage Financier Simplifié & Vision Dirigeant",
      description: "Une interface claire inspirée de Pennylane et Ramp pour offrir au dirigeant une lisibilité totale sur sa trésorerie multi-banques, ses créances échues et ses obligations fiscales sans jargon technique.",
      features: [
        "Consolidation instantanée Trésorerie (Banque 521, Caisse 571, Mobile Money 582)",
        "Suivi des retards clients et alertes fournisseurs échus",
        "Échéancier fiscal et social automatisé (TVA, BRS, IPRES, CSS, CNSS)",
        "Contrôle des écritures d'attente (compte 471) en temps réel",
      ],
      link: "/cockpit",
      badge: "Vue Dirigeant & CFO",
    },
    {
      id: "ingestion",
      label: "Ingestion WhatsApp & OCR",
      icon: MessageCircle,
      title: "Collecte Passive des Pièces & Zero-Touch Bookkeeping",
      description: "Vos clients ne perdent plus leurs reçus : ils envoient simplement une photo de ticket ou un reçu Mobile Money sur WhatsApp. L'IA extrait les mentions légales, contrôle le NIF et pré-impute l'écriture SYSCOHADA.",
      features: [
        "Reconnaissance multi-fournisseurs (TotalEnergies, Orange, Senelec, Sodeci, Wave)",
        "Application stricte des règles de déductibilité TVA (Directive TVA UEMOA)",
        "Génération d'écritures d'achat et de caisse équilibrées au centime près",
        "Validation groupée (Batch Processing) par le collaborateur en 1 clic",
      ],
      link: "/pieces/smart-ingestion",
      badge: "IA & Automatisation",
    },
    {
      id: "banque",
      label: "Rapprochement Zero-Touch",
      icon: Landmark,
      title: "Rapprochement Bancaire & Mobile Money Intelligent à 98%",
      description: "Le premier moteur comptable africain capable de réconcilier les flux Mobile Money en isolant automatiquement la commission d'opérateur (compte 6318) et la retenue à la source BRS de 5% (compte 4472).",
      features: [
        "Détection et traitement automatique des frais Wave (1%) et Orange Money",
        "Prise en compte de la retenue BRS 5% avec imputation au compte 4472",
        "Matching intelligent tolérant aux libellés bancaires tronqués",
        "Apurement et lettrage en grand livre sans ajustement manuel récurrent",
      ],
      link: "/banque/rapprochement-zero-touch",
      badge: "FinTech & Trésorerie",
    },
    {
      id: "facturation",
      label: "Facturation Électronique DGI",
      icon: QrCode,
      title: "Facturation Normalisée & Inviolabilité Fiscale Régionale",
      description: "Connexion directe avec les réglementations de facturation électronique certifiée en vigueur dans la zone : e-MECeF (Bénin), F-eDF (Côte d'Ivoire) et e-Facture (Sénégal) avec QR Code inviolable.",
      features: [
        "Génération automatique du Code Unique Fiscale (CUF ou NIM Machine)",
        "Scellement cryptographique SHA-256 et horodatage certifié",
        "QR Code de contrôle imprimable directement vérifiable par l'administration",
        "Ventilation par groupes de taxation (Groupe A 18%, Groupe B Exonéré, etc.)",
      ],
      link: "/fiscalite/facturation-electronique",
      badge: "Conformité Fiscale DGI",
    },
    {
      id: "practice",
      label: "Rentabilité Cabinet & Practice",
      icon: Briefcase,
      title: "Pilotage de la Marge par Mission & Heures Passées",
      description: "Transformez la gestion de votre cabinet d'expertise comptable : suivez le coût de revient réel de chaque dossier, mesurez votre taux horaire effectif et identifiez immédiatement les missions sous-facturées.",
      features: [
        "Valorisation horaire par grade (Associé, Chef de mission, Confirmé, Junior)",
        "Comparaison temps budgétés vs temps réels passés par dossier",
        "Alerte automatique en cas de dérive de temps non planifiée (>15%)",
        "Générateur de lettre d'avenant d'honoraires conforme à la déontologie ONECCA",
      ],
      link: "/cabinet/rentabilite-missions",
      badge: "Management de Cabinet",
    },
  ];

  const paysOhada = [
    { drapeau: "🇸🇳", nom: "Sénégal" },
    { drapeau: "🇨🇮", nom: "Côte d'Ivoire" },
    { drapeau: "🇨🇲", nom: "Cameroun" },
    { drapeau: "🇧🇯", nom: "Bénin" },
    { drapeau: "🇹🇬", nom: "Togo" },
    { drapeau: "🇲🇱", nom: "Mali" },
    { drapeau: "🇧🇫", nom: "Burkina Faso" },
    { drapeau: "🇬🇳", nom: "Guinée" },
    { drapeau: "🇬🇦", nom: "Gabon" },
    { drapeau: "🇨🇬", nom: "Congo" },
    { drapeau: "🇳🇪", nom: "Niger" },
    { drapeau: "🇹🇩", nom: "Tchad" },
    { drapeau: "🇨🇫", nom: "RCA" },
    { drapeau: "🇬🇶", nom: "Guinée Éq." },
    { drapeau: "🇬🇼", nom: "Guinée-Bissau" },
    { drapeau: "🇰🇲", nom: "Comores" },
    { drapeau: "🇨🇩", nom: "RDC" },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-emerald-500 selection:text-white">
      {/* ─────────────────────────────────────────────────────────────
          1. NAVIGATION BAR MONDIALE
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              C
            </div>
            <div>
              <div className="text-xl font-black tracking-tight flex items-center gap-1">
                <span className="text-white">CABINET</span>
                <span className="text-amber-400">360</span>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase block -mt-1">
                L'OS Financier & Comptable OHADA
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-300">
            <a href="#fonctionnalites" className="hover:text-emerald-400 transition-colors">
              Fonctionnalités
            </a>
            <a href="#showcase" className="hover:text-emerald-400 transition-colors">
              Expérience 360
            </a>
            <a href="#roi" className="hover:text-emerald-400 transition-colors">
              Simulateur ROI
            </a>
            <a href="#ohada" className="hover:text-emerald-400 transition-colors">
              17 Pays OHADA
            </a>
            <a href="#faq" className="hover:text-emerald-400 transition-colors">
              FAQ
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
            >
              <span>Découvrir le Cockpit</span>
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-lg shadow-emerald-600/25 transition-all transform hover:-translate-y-0.5"
            >
              <Lock size={13} />
              <span>Se Connecter</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. HERO SECTION HAUTE FIDÉLITÉ
      ───────────────────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-24 md:pt-24 md:pb-32 overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/15 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 right-1/4 w-[400px] h-[250px] bg-teal-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Badge Eyebrow */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-8 shadow-sm">
            <Sparkles size={13} className="text-emerald-400" />
            <span>NOUVELLE GÉNÉRATION 2.0 • CONFORME SYSCOHADA RÉVISÉ & DIRECTIVES UEMOA/CEMAC</span>
          </div>

          {/* Main Title */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1] max-w-5xl mx-auto mb-6">
            L'Excellence Comptable & Financière Réinventée pour la{" "}
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
              Zone OHADA
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg md:text-xl text-slate-400 max-w-3xl mx-auto mb-10 leading-relaxed font-normal">
            Du <strong className="text-slate-200">Zero-Touch Bookkeeping</strong> par WhatsApp à la{" "}
            <strong className="text-slate-200">Liasse Fiscale certifiée</strong>, en passant par le rapprochement bancaire Mobile Money à 98%. Conçu pour les experts-comptables, DAF et dirigeants d'Afrique de l'Ouest et Centrale.
          </p>

          {/* Call to Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto mb-16">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-xl shadow-emerald-600/30 transition-all transform hover:-translate-y-0.5"
            >
              <Lock size={16} />
              <span>Accéder à mon Espace (Connexion)</span>
              <ArrowRight size={16} />
            </Link>

            <Link
              href="/cockpit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition"
            >
              <span>Explorer le Cockpit 360</span>
              <ExternalLink size={14} />
            </Link>
          </div>

          {/* Trust Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto pt-8 border-t border-slate-900 text-left">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-emerald-400 flex-shrink-0" size={20} />
              <div>
                <div className="text-xs font-bold text-white">Chiffrement TLS & Multi-Tenant</div>
                <div className="text-[11px] text-slate-500">Isolation stricte des données</div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Globe2 className="text-teal-400 flex-shrink-0" size={20} />
              <div>
                <div className="text-xs font-bold text-white">17 États Membres OHADA</div>
                <div className="text-[11px] text-slate-500">UEMOA • CEMAC • RDC • Guinée</div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Zap className="text-amber-400 flex-shrink-0" size={20} />
              <div>
                <div className="text-xs font-bold text-white">328 Écrans Métier</div>
                <div className="text-[11px] text-slate-500">Plateforme la plus exhaustive</div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Award className="text-blue-400 flex-shrink-0" size={20} />
              <div>
                <div className="text-xs font-bold text-white">Déontologie ONECCA</div>
                <div className="text-[11px] text-slate-500">Normes ISA & AUDCIF certifiées</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. INTERACTIVE SHOWCASE TABS (DÉMO VISUELLE HAUTE FIDÉLITÉ)
      ───────────────────────────────────────────────────────────── */}
      <section id="showcase" className="py-20 bg-slate-900/50 border-y border-slate-800/80 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
              L'Expérience Utilisateur de Nouvelle Génération
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Tout ce dont votre cabinet et vos clients ont besoin, en une seule plateforme.
            </h2>
          </div>

          {/* Tabs Selector */}
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {showcaseTabs.map((tab, idx) => {
              const Icon = tab.icon;
              const isActive = activeShowcaseTab === idx;

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveShowcaseTab(idx)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
                  }`}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Card Showcase */}
          {(() => {
            const current = showcaseTabs[activeShowcaseTab];
            return (
              <div className="bg-slate-950 rounded-3xl border border-slate-800 p-6 md:p-10 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 space-y-6">
                  <div className="inline-block bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 text-xs font-bold px-3 py-1 rounded-full">
                    {current.badge}
                  </div>
                  <h3 className="text-xl sm:text-3xl font-extrabold text-white leading-tight">
                    {current.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed font-normal">
                    {current.description}
                  </p>

                  <div className="space-y-3 pt-2">
                    {current.features.map((f, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-slate-300">
                        <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4">
                    <Link
                      href={current.link}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md transition"
                    >
                      <span>Tester ce module en direct</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>

                {/* Simulated UI Window */}
                <div className="lg:col-span-6 bg-slate-900/90 rounded-2xl border border-slate-800 p-5 shadow-inner space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                      <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                      <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                      <span className="font-mono text-[10px] text-slate-500 ml-2">cabinet360.com{current.link}</span>
                    </div>
                    <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded font-mono">SYSCOHADA v2.0</span>
                  </div>

                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800/80 space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-semibold">Statut de Traitement</span>
                      <span className="text-emerald-400 font-bold flex items-center gap-1">
                        <Sparkles size={12} />
                        Automatisé à 98%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 w-[98%]" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Temps Gagné / Dossier</span>
                      <span className="text-base font-bold text-white">3h 30 min / mois</span>
                    </div>
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] uppercase text-slate-500 font-semibold block">Conformité Fiscale</span>
                      <span className="text-base font-bold text-emerald-400">100% AUDCIF</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. SIMULATEUR ROI GAIN DE TEMPS (POUR CABINETS COMPTABLES)
      ───────────────────────────────────────────────────────────── */}
      <section id="roi" className="py-20 relative">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-3xl border border-slate-800 p-8 md:p-12 shadow-2xl">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
                Simulateur de Rentabilité Cabinet
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Combien d'heures et de chiffre d'affaires pouvez-vous libérer ?
              </h2>
              <p className="text-xs text-slate-400 mt-2">
                Calculez l'impact direct de l'automatisation WhatsApp et du rapprochement bancaire Zero-Touch sur votre portefeuille.
              </p>
            </div>

            {/* Slider */}
            <div className="max-w-lg mx-auto mb-10 space-y-3">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-400">Nombre de dossiers clients suivis :</span>
                <span className="text-emerald-400 text-sm font-mono">{dossiersCount} dossiers</span>
              </div>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={dossiersCount}
                onChange={(e) => setDossiersCount(Number(e.target.value))}
                className="w-full accent-emerald-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>10 dossiers</span>
                <span>75 dossiers</span>
                <span>150 dossiers</span>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-xl mx-auto text-center">
              <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800/80">
                <div className="text-xs text-slate-400 uppercase font-semibold mb-1">Heures Libérées par Mois</div>
                <div className="text-3xl sm:text-4xl font-black text-emerald-400">{heuresGagneesMois} heures</div>
                <div className="text-[11px] text-slate-500 mt-1">Soit l'équivalent d'un collaborateur à temps plein</div>
              </div>

              <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800/80">
                <div className="text-xs text-slate-400 uppercase font-semibold mb-1">Valeur de Production Gagnée</div>
                <div className="text-3xl sm:text-4xl font-black text-amber-400">{economieAnnuelleXOF} XOF</div>
                <div className="text-[11px] text-slate-500 mt-1">Sur la base d'un coût horaire moyen de 8 500 F</div>
              </div>
            </div>

            <div className="text-center mt-10">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/20 transition"
              >
                <span>Accéder à mon espace cabinet</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. LES 17 PAYS DE L'ESPACE OHADA
      ───────────────────────────────────────────────────────────── */}
      <section id="ohada" className="py-16 bg-slate-900/30 border-t border-slate-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
            Déployé & Utilisé à Travers les 17 États Membres de l'OHADA
          </span>

          <div className="flex flex-wrap justify-center gap-3 max-w-4xl mx-auto mt-6">
            {paysOhada.map((p, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300"
              >
                <span className="text-base">{p.drapeau}</span>
                <span>{p.nom}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. FAQ SECTION
      ───────────────────────────────────────────────────────────── */}
      <section id="faq" className="py-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Questions Fréquentes</h2>
          <p className="text-xs text-slate-400 mt-1">Tout ce que vous devez savoir pour démarrer avec Cabinet 360.</p>
        </div>

        <div className="space-y-4">
          {[
            {
              q: "Comment mes clients peuvent-ils transmettre leurs pièces par WhatsApp ?",
              a: "Chaque cabinet dispose d'un numéro WhatsApp ou d'un lien d'envoi dédié. Le client envoie une photo de son ticket de caisse, une facture ou une capture de transfert Wave/Orange Money. L'OCR extrait les montants, le NIF, et pré-génère l'écriture comptable prête à être validée au cabinet.",
            },
            {
              q: "La plateforme est-elle strictement conforme au SYSCOHADA Révisé ?",
              a: "Oui. Le plan de comptes, les règles d'amortissement, le retraitement du crédit-bail (AUDCIF Art. 37-38), les indemnités de fin de carrière (Note 16) et la cascade des SIG sont intégrés nativement sans aucun forçage comptable.",
            },
            {
              q: "Comment fonctionne la facturation électronique certifiée (e-MECeF / F-eDF) ?",
              a: "Cabinet 360 génère automatiquement le Code Unique de Facture (CUF ou NIM Machine), appose une signature d'inviolabilité cryptographique et produit le QR Code fiscal officiel directement imprimable sur chaque facture.",
            },
            {
              q: "Mes données comptables sont-elles sécurisées et confidentielles ?",
              a: "Absolument. Chaque cabinet bénéficie d'une étanchéité stricte (isolation multi-tenant). Les flux sont chiffrés en TLS de bout en bout et les accès collaborateurs sont cloisonnés selon leurs habilitations déontologiques.",
            },
          ].map((item, idx) => {
            const isOpen = faqOpenIndex === idx;
            return (
              <div
                key={idx}
                className="bg-slate-900/80 rounded-2xl border border-slate-800 overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-sm text-slate-200 hover:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    size={16}
                    className={`transform transition-transform text-slate-400 ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 text-xs text-slate-400 leading-relaxed border-t border-slate-800/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          7. BANNIÈRE D'APPEL À L'ACTION AVANT CONNEXION
      ───────────────────────────────────────────────────────────── */}
      <section className="py-20 relative overflow-hidden bg-gradient-to-t from-emerald-950/40 via-slate-950 to-slate-950 border-t border-slate-800">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-6">
          <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-400 block">
            Prêt à moderniser votre gestion ?
          </span>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Accédez dès maintenant à votre espace professionnel
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Connectez-vous avec vos identifiants administrateur ou collaborateur pour accéder à l'ensemble des 328 modules et piloter vos dossiers.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-xl shadow-emerald-600/30 transition-all transform hover:-translate-y-0.5"
            >
              <Lock size={16} />
              <span>Se Connecter au Cabinet 360</span>
              <ArrowRight size={16} />
            </Link>

            <Link
              href="/plan"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-400 hover:text-white bg-slate-900 border border-slate-800 transition"
            >
              <span>Consulter le Plan des 328 Écrans</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          8. FOOTER MODERNE & MENTIONS LÉGALES
      ───────────────────────────────────────────────────────────── */}
      <footer className="py-12 bg-slate-950 border-t border-slate-900 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-sm">
              C
            </div>
            <div>
              <span className="font-bold text-slate-300">CABINET 360</span>
              <span className="text-[10px] text-slate-500 block">Plateforme Financière & Fiscale Zone OHADA</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[11px]">
            <Link href="/login" className="hover:text-emerald-400 transition-colors">Connexion</Link>
            <Link href="/cockpit" className="hover:text-emerald-400 transition-colors">Cockpit Client</Link>
            <Link href="/plan" className="hover:text-emerald-400 transition-colors">Index des Écrans</Link>
            <Link href="/documentation" className="hover:text-emerald-400 transition-colors">Documentation</Link>
          </div>

          <div className="text-[11px] text-slate-600">
            © {new Date().getFullYear()} Cabinet 360 • Conforme AUDCIF, UEMOA & CEMAC
          </div>
        </div>
      </footer>
    </div>
  );
}
