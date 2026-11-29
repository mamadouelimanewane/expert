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
  Monitor,
  Send,
  Layers,
  FileCheck,
  AlertTriangle,
  Receipt,
  BarChart3,
  Cpu,
} from "lucide-react";

export default function WorldClassLandingPage() {
  // Persona switcher: "cabinet" (Expert-Comptable / CAC) ou "pme" (Dirigeant PME / DAF)
  const [persona, setPersona] = useState<"cabinet" | "pme">("cabinet");

  // Showcases & Tabs
  const [activePoleTab, setActivePoleTab] = useState<number>(0);
  const [workflowMode, setWorkflowMode] = useState<"coproduction" | "delegation">("coproduction");

  // Simulateur ROI Cabinet
  const [dossiersCount, setDossiersCount] = useState<number>(35);
  const heuresGagneesMois = Math.round(dossiersCount * 3.5);
  const economieAnnuelleXOF = (heuresGagneesMois * 12 * 8_500).toLocaleString("fr-FR");

  // FAQ
  const [faqOpenIndex, setFaqOpenIndex] = useState<number | null>(null);
  const toggleFaq = (idx: number) => {
    setFaqOpenIndex(faqOpenIndex === idx ? null : idx);
  };

  // Les 7 Pôles d'Excellence du Cabinet d'Expertise Comptable
  const polesMetierCabinet = [
    {
      id: "comptabilite",
      nomCourt: "Comptabilité AUDCIF",
      titre: "Production Comptable & États Financiers SYSCOHADA",
      badge: "Système Normal & SMT",
      icon: FilePieChart,
      accentColor: "from-emerald-500 to-teal-400",
      description: "Génération haute fidélité de la Plaquette Annuelle des Comptes au format Big 4 (ISRE 2400) avec attestation de l'expert-comptable, Bilan, Compte de résultat, cascade exacte des SIG et les 36 Notes annexes.",
      pointsForts: [
        "Tableau des Flux de Trésorerie (TFT) : équilibre parfait exploitation, investissement et financement",
        "Retraitement Crédit-Bail / Leasing conforme AUDCIF Art. 37-38 (emprunt équivalent & quote-part)",
        "Calcul actuariel des Indemnités de Fin de Carrière (IFC Note 16 / IAS 19)",
        "Audit automatique du Cut-Off & extournes d'inventaire au 01/01/N+1 (FNP, CCA, FAE, PCA)",
      ],
      link: "/reporting/plaquette-annuelle",
    },
    {
      id: "fiscalite",
      nomCourt: "Fiscalité & E-Invoicing",
      titre: "Fiscalité Stratégique, Liasses & Facturation DGI",
      badge: "Directives UEMOA / CEMAC",
      icon: QrCode,
      accentColor: "from-teal-500 to-cyan-400",
      description: "Conformité fiscale totale à l'échelle régionale : de l'optimisation du prorata de TVA aux liasses fiscales automatisées et à la certification électronique des factures avec signature QR Code.",
      pointsForts: [
        "Facturation Électronique Certifiée : connecteurs e-MECeF (Bénin), F-eDF (Côte d'Ivoire) et e-Facture (Sénégal)",
        "Optimiseur Prorata TVA (Directive 02/98/CM) & prévention des rejets de déduction",
        "Documentation Prix de Transfert (Local File / Master File) conforme OCDE & UEMOA",
        "Scanner fiscal prédictif et assistance documentaire lors des contrôles de la DGI",
      ],
      link: "/fiscalite/facturation-electronique",
    },
    {
      id: "audit-cac",
      nomCourt: "Commissariat aux Comptes",
      titre: "Suite CAC & Audit Forensique Anti-Fraude",
      badge: "Normes Internationales ISA",
      icon: ShieldCheck,
      accentColor: "from-blue-500 to-indigo-400",
      description: "Dossier de révision numérique complet et outillage d'audit légal selon les normes ISA 230, 240, 500 et 505 pour sécuriser l'opinion du Commissaire aux Comptes.",
      pointsForts: [
        "Audit Forensique JET (Journal Entry Testing ISA 240) & détection de fraudes par loi de Benford",
        "Audit des Conventions Réglementées (Art. 438 AUSCGIE) & cartographie du risque pénal",
        "Circularisation bancaire et tiers automatisée avec suivi des confirmations",
        "Générateur des Rapports Général et Spécial du CAC prêts pour l'AGOA",
      ],
      link: "/audit/forensique-jet",
    },
    {
      id: "juridique",
      nomCourt: "Juridique des Sociétés",
      titre: "Secrétariat Juridique & Actes de Sociétés OHADA",
      badge: "AUSCGIE & AUPSRVE",
      icon: Scale,
      accentColor: "from-amber-500 to-orange-400",
      description: "Accompagnement juridique de la vie des sociétés : de la rédaction automatisée des statuts et PV d'assemblées à la gestion des alertes légales sur capitaux propres.",
      pointsForts: [
        "Simulateur Reconstitution Capitaux Propres & Procédure d'Alerte (Art. 664 & 371 AUSCGIE)",
        "Générateur d'actes juridiques (Statuts SARL/SA, pactes, cessions de parts, AGOA/AGE)",
        "Recouvrement Judiciaire AUPSRVE : requêtes en injonction de payer et protocoles",
        "Registre des Bénéficiaires Effectifs (RBE) et conformité anti-blanchiment LCB-FT",
      ],
      link: "/legal/reconstitution-capitaux-propres",
    },
    {
      id: "paie",
      nomCourt: "Paie & Social Multi-Pays",
      titre: "Moteur de Paie Régional & Déclarations Sociales",
      badge: "Sénégal, CI, Cameroun, Bénin...",
      icon: Users,
      accentColor: "from-purple-500 to-pink-400",
      description: "Gestion unifiée des bulletins de paie et charges sociales conforme aux codes du travail et barèmes fiscaux de chaque État membre.",
      pointsForts: [
        "Multi-pays : barèmes Sénégal (IPRES/CSS/VCS), Côte d'Ivoire (CNPS/CMU/ITS), Cameroun...",
        "Cadrage mensuel automatique Paie ⇄ Comptabilité (comptes 66, 42, 43)",
        "Calcul des indemnités de fin de carrière, congés payés et préavis de rupture",
        "Télé-déclarations sociales et états récapitulatifs annuels",
      ],
      link: "/social/paie",
    },
    {
      id: "corporate-finance",
      nomCourt: "Corporate Finance & M&A",
      titre: "Évaluation Financière, Due Diligence & Levée de Fonds",
      badge: "Notation BCEAO & QoE",
      icon: TrendingUp,
      accentColor: "from-emerald-400 to-cyan-400",
      description: "Conseil financier à haute valeur ajoutée : évaluation d'entreprise, audit d'acquisition pour fonds d'investissement et montage de dossiers de financement bancaire.",
      pointsForts: [
        "Évaluation multicritères : DCF (flux actualisés), Multiples d'EBITDA et Actif Net Réévalué",
        "Due Diligence financière d'acquisition (Quality of Earnings - QoE)",
        "Dossier de Financement Bancaire & scoring financier conforme aux critères BCEAO",
        "Restructurations d'entreprises, fusions-acquisitions et scissions AUSCGIE",
      ],
      link: "/analyse-financiere/scoring-pme",
    },
    {
      id: "practice-mgmt",
      nomCourt: "Practice Management",
      titre: "Pilotage de la Rentabilité du Cabinet & Marges",
      badge: "Modèle Karbon / Linear",
      icon: Briefcase,
      accentColor: "from-cyan-500 to-blue-500",
      description: "Mesurez la rentabilité exacte de votre cabinet : suivez le coût de revient de chaque mission, comparez temps budgétés et temps réels et émettez des avenants d'honoraires justifiés.",
      pointsForts: [
        "Valorisation horaire par grade (Associé, Chef de mission, Confirmé, Junior)",
        "Calcul en direct du taux horaire effectif de facturation et de la marge brute par dossier",
        "Alerte automatique en cas de dérive d'heures non planifiée (>15%)",
        "Génération de lettres d'avenant d'honoraires conformes à la déontologie ONECCA",
      ],
      link: "/cabinet/rentabilite-missions",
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
    <div className="min-h-screen bg-[#070B14] text-slate-100 font-sans selection:bg-emerald-500 selection:text-white relative overflow-x-hidden">
      {/* ─────────────────────────────────────────────────────────────
          1. NAVIGATION BAR MONDIALE (Ramp / Stripe Style)
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#070B14]/85 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 flex items-center justify-center text-white font-black text-xl shadow-lg shadow-emerald-500/25 group-hover:scale-105 transition-transform">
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
          <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold text-slate-300">
            <a href="#poles-expertise" className="hover:text-emerald-400 transition-colors">
              Les 7 Pôles Cabinet
            </a>
            <a href="#collaboration-pme" className="hover:text-emerald-400 transition-colors">
              Connexion PME
            </a>
            <a href="#showcase" className="hover:text-emerald-400 transition-colors">
              Showcase Métier
            </a>
            <a href="#roi" className="hover:text-emerald-400 transition-colors">
              Simulateur ROI
            </a>
            <a href="#ohada" className="hover:text-emerald-400 transition-colors">
              17 Pays OHADA
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition"
            >
              <span>Découvrir le Cockpit</span>
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-lg shadow-emerald-600/30 transition-all transform hover:-translate-y-0.5"
            >
              <Lock size={13} />
              <span>Se Connecter</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. HERO SECTION & DUAL-PERSONA SWITCHER (Inspiré de Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 overflow-hidden">
        {/* Glow Effects (Ramp Emerald/Cyan Glow) */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-emerald-500/15 rounded-full blur-[150px] pointer-events-none" />
        <div className="absolute top-1/3 right-1/4 w-[450px] h-[250px] bg-cyan-500/10 rounded-full blur-[130px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Dual Persona Switcher (Bouton 1 Cabinet vs Bouton 2 PME) */}
          <div className="inline-flex p-1.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-2xl mb-8 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setPersona("cabinet")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                persona === "cabinet"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 scale-102"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Briefcase size={14} />
              <span>Pour les Cabinets d'Expertise Comptable & CAC</span>
            </button>

            <button
              type="button"
              onClick={() => setPersona("pme")}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                persona === "pme"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 scale-102"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Building2 size={14} />
              <span>Pour les Dirigeants de PME & Directeurs Financiers</span>
            </button>
          </div>

          {/* DYNAMIC HERO CONTENT SELON LE PERSONA CHOISI */}
          {persona === "cabinet" ? (
            <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-xs font-bold shadow-sm">
                <Sparkles size={13} className="text-emerald-400" />
                <span>SUITE INTÉGRALE CABINET 360 • CONFORME ORDRE ONECCA & NORMES ISA / AUDCIF</span>
              </div>

              {/* Titre 1 Demandé par l'utilisateur */}
              <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1]">
                Automatisez la tenue, bouclez vos liasses SYSCOHADA et{" "}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 bg-clip-text text-transparent">
                  pilotez la marge de vos missions.
                </span>
              </h1>

              {/* Sous-titre Cabinet */}
              <p className="text-base sm:text-lg md:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed font-normal">
                La plateforme tout-en-un de référence pour l'expert-comptable africain : saisie en lot accélérée, audit cut-off automatique avec extournes N+1, rapprochement bancaire Mobile Money à 98% et respect strict de la déontologie ONECCA.
              </p>

              {/* CTA Buttons Cabinet */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 max-w-md mx-auto">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-xl shadow-emerald-600/35 transition-all transform hover:-translate-y-0.5"
                >
                  <Lock size={16} />
                  <span>Accéder à mon Espace Cabinet</span>
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/plan"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition"
                >
                  <span>Explorer les 328 Écrans</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-950/80 border border-teal-500/30 text-teal-400 text-xs font-bold shadow-sm">
                <Smartphone size={13} className="text-teal-400" />
                <span>ESPACE DIRIGEANT PME • APPLICATION CONNECTÉE À VOTRE EXPERT-COMPTABLE</span>
              </div>

              {/* Titre 2 Demandé par l'utilisateur */}
              <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1]">
                Votre trésorerie en direct, vos reçus envoyés par WhatsApp et{" "}
                <span className="bg-gradient-to-r from-teal-400 via-emerald-300 to-amber-300 bg-clip-text text-transparent">
                  vos paiements Mobile Money en 1 clic.
                </span>
              </h1>

              {/* Sous-titre PME */}
              <p className="text-base sm:text-lg md:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed font-normal">
                Zéro jargon comptable, zéro prise de tête : installez l'application sur votre PC ou smartphone via le lien de votre cabinet, ou envoyez simplement vos justificatifs par WhatsApp pour que votre expert s'occupe de tout.
              </p>

              {/* CTA Buttons PME */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 max-w-md mx-auto">
                <Link
                  href="/cockpit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-teal-600 via-emerald-500 to-emerald-600 hover:from-teal-500 hover:to-emerald-400 shadow-xl shadow-teal-600/35 transition-all transform hover:-translate-y-0.5"
                >
                  <span>Ouvrir le Cockpit PME 360</span>
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-sm font-semibold text-slate-300 hover:text-white bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition"
                >
                  <Lock size={14} />
                  <span>Se Connecter au Portail</span>
                </Link>
              </div>
            </div>
          )}

          {/* Trust Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto pt-12 mt-12 border-t border-slate-900 text-left">
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl font-black text-white">328 Écrans</div>
              <div className="text-[11px] text-slate-400">94 sections métier complètes</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl font-black text-emerald-400">98% Auto-Match</div>
              <div className="text-[11px] text-slate-400">Banque & Mobile Money lettrés</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl font-black text-cyan-400">17 États OHADA</div>
              <div className="text-[11px] text-slate-400">UEMOA • CEMAC • Guinée • RDC</div>
            </div>
            <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/60">
              <div className="text-xl font-black text-amber-400">100% AUDCIF</div>
              <div className="text-[11px] text-slate-400">Conforme Ordre ONECCA / IFAC</div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. SECTION CLÉ : LA PASSERELLE CABINET ⇄ PME
      ───────────────────────────────────────────────────────────── */}
      <section id="collaboration-pme" className="py-20 bg-slate-900/50 border-y border-slate-800/80 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
              L'Architecture Collaborative Moderne
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Comment le Cabinet Connecte & Équipe ses Clients PME
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Le cabinet d'expertise comptable génère pour chaque PME une URL dédiée permettant d'installer l'application sur son PC/Mac ou smartphone. Deux modes au choix selon la maturité de l'entreprise :
            </p>
          </div>

          {/* Visual Step Workflow (Le parcours en 3 temps) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-emerald-950 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-sm mb-4">
                1
              </div>
              <h3 className="text-base font-bold text-white mb-2">Le Cabinet Génère l'URL Client</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Depuis son espace, l'expert crée un accès sécurisé nominatif pour la PME avec ses droits personnalisés (facturation, consultation trésorerie, import).
              </p>
            </div>

            <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-teal-950 text-teal-400 border border-teal-500/30 flex items-center justify-center font-bold text-sm mb-4">
                2
              </div>
              <h3 className="text-base font-bold text-white mb-2">La PME Installe l'App (PWA)</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Le dirigeant clique sur le lien et installe l'application en 1 seconde sur son ordinateur de bureau ou son mobile sans passer par les stores d'applications.
              </p>
            </div>

            <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 relative">
              <div className="w-10 h-10 rounded-xl bg-cyan-950 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-bold text-sm mb-4">
                3
              </div>
              <h3 className="text-base font-bold text-white mb-2">Synchronisation Continue</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Toutes les opérations saisies ou pièces transmises arrivent instantanément dans la tour de contrôle du cabinet pour révision et validation.
              </p>
            </div>
          </div>

          {/* Interactive Toggle: Mode 1 Co-production vs Mode 2 Délégation Totale */}
          <div className="bg-slate-950 rounded-3xl border border-slate-800 p-6 md:p-10 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800 mb-8">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Choisissez le mode de fonctionnement avec votre client :
                </span>
                <h4 className="text-lg font-bold text-white mt-1">
                  {workflowMode === "coproduction"
                    ? "Mode Co-Production : Le Dirigeant PME Saisit et Pilote"
                    : "Mode Délégation Totale : La PME Transmet, le Cabinet Tient Tout"}
                </h4>
              </div>

              <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => setWorkflowMode("coproduction")}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    workflowMode === "coproduction"
                      ? "bg-emerald-600 text-white shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Monitor size={13} className="inline mr-1.5" />
                  Mode 1 : Co-Production (PME Autonome)
                </button>

                <button
                  type="button"
                  onClick={() => setWorkflowMode("delegation")}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    workflowMode === "delegation"
                      ? "bg-teal-600 text-white shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <MessageCircle size={13} className="inline mr-1.5" />
                  Mode 2 : Délégation Totale (WhatsApp)
                </button>
              </div>
            </div>

            {/* Content of Selected Mode */}
            {workflowMode === "coproduction" ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fade-in">
                <div className="lg:col-span-6 space-y-4">
                  <span className="inline-block bg-emerald-950 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full border border-emerald-500/20">
                    Pour les PME Structurées
                  </span>
                  <h3 className="text-2xl font-extrabold text-white">
                    Le dirigeant et son équipe émettent leurs factures et suivent leur trésorerie
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Grâce à l'application installée sur leur machine, ils créent des devis, génèrent des factures conformes DGI, relancent leurs clients par Mobile Money et consultent leurs comptes bancaires en direct.
                  </p>
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-emerald-400" />
                      <span>Émission de factures avec QR Code officiel e-MECeF / F-eDF</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-emerald-400" />
                      <span>Suivi du solde bancaire unifié et des comptes Mobile Money (Wave, Orange)</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-emerald-400" />
                      <span>Transmission en 1 clic vers le grand livre de l'expert-comptable</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 p-5 bg-slate-900 rounded-2xl border border-slate-800 space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-slate-400 pb-2 border-b border-slate-800">
                    <span>PORTAIL PME ➔ CABINET</span>
                    <span className="text-emerald-400">● Synchronisé en direct</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                    <div>
                      <div className="text-white font-bold">Facture Client N° FAC-2025-089</div>
                      <div className="text-[11px] text-slate-500">Comptoir Général d'Importation</div>
                    </div>
                    <span className="text-emerald-400 font-bold">11 682 000 XOF</span>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center">
                    <div>
                      <div className="text-white font-bold">Solde Trésorerie Actuelle</div>
                      <div className="text-[11px] text-slate-500">Banque + Wave Business</div>
                    </div>
                    <span className="text-white font-bold">48 000 000 XOF</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fade-in">
                <div className="lg:col-span-6 space-y-4">
                  <span className="inline-block bg-teal-950 text-teal-400 text-xs font-bold px-3 py-1 rounded-full border border-teal-500/20">
                    Pour les Dirigeants Pressés & Commerçants
                  </span>
                  <h3 className="text-2xl font-extrabold text-white">
                    Le dirigeant ne saisit rien : il envoie ses photos de reçus par WhatsApp
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Finie la boîte à chaussures en fin d'année. Dès qu'une dépense est effectuée (carburant, restaurant, quittance, facture fournisseur), le commerçant la photographie et l'envoie sur le numéro WhatsApp du cabinet.
                  </p>
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-teal-400" />
                      <span>L'IA OCR extrait automatiquement le fournisseur, les montants et le NIF</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-teal-400" />
                      <span>Pré-génération immédiate de l'écriture SYSCOHADA (Débit charge vs Crédit caisse/Wave)</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 size={15} className="text-teal-400" />
                      <span>L'expert-comptable valide les écritures par lots en quelques secondes</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 p-5 bg-slate-900 rounded-2xl border border-slate-800 space-y-3 font-mono text-xs">
                  <div className="flex justify-between text-slate-400 pb-2 border-b border-slate-800">
                    <span>WHATSAPP BOT DU CABINET</span>
                    <span className="text-teal-400">● Reçu il y a 2 min</span>
                  </div>
                  <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl space-y-1">
                    <div className="text-emerald-300 font-bold">📷 Photo reçue : Recu_Total_Super.jpg</div>
                    <div className="text-[11px] text-slate-300">
                      Montant : 45 000 FCFA • Fournisseur : TotalEnergies • NIF : 001294829
                    </div>
                    <div className="text-[10px] text-emerald-400 font-bold pt-1">
                      ✓ Écriture proposée : Débit 606100 (45 000 F) / Crédit 571100 (45 000 F)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. LES 7 PÔLES D'EXCELLENCE DU CABINET D'EXPERTISE COMPTABLE
      ───────────────────────────────────────────────────────────── */}
      <section id="poles-expertise" className="py-24 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
              Bien Plus Qu'un Outil de Tenue
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
              L'Ensemble des Métiers du Cabinet d'Expertise Comptable Réunis
            </h2>
            <p className="text-sm text-slate-400 mt-3">
              Cabinet 360 équipe votre cabinet sur toute la chaîne de valeur : comptabilité approfondie, fiscalité, commissariat aux comptes, secrétariat juridique, paie, corporate finance et gestion de cabinet.
            </p>
          </div>

          {/* Grid of 7 Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {polesMetierCabinet.map((pole, idx) => {
              const Icon = pole.icon;
              return (
                <div
                  key={pole.id}
                  className="bg-slate-900/60 rounded-3xl border border-slate-800/80 p-7 hover:border-slate-700 transition-all hover:-translate-y-1 group flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-12 h-12 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                        <Icon size={24} />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-950 text-slate-400 border border-slate-800">
                        {pole.badge}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors">
                      {pole.titre}
                    </h3>

                    <p className="text-xs text-slate-400 leading-relaxed font-normal">
                      {pole.description}
                    </p>

                    <div className="space-y-2 pt-2 border-t border-slate-800/60">
                      {pole.pointsForts.map((pt, i) => (
                        <div key={i} className="flex items-start gap-2 text-[11px] text-slate-300">
                          <CheckCircle2 size={13} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <Link
                      href={pole.link}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
                    >
                      <span>Accéder au module {pole.nomCourt}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. SHOWCASE INTERACTIF PAR ONGLETS (Live Experience)
      ───────────────────────────────────────────────────────────── */}
      <section id="showcase" className="py-20 bg-slate-900/40 border-y border-slate-800/80 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
              Démonstration Haute Fidélité
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
              Explorez l'Expérience Logicielle en Action
            </h2>
          </div>

          {/* Tab Selector */}
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {polesMetierCabinet.map((pole, idx) => (
              <button
                key={pole.id}
                onClick={() => setActivePoleTab(idx)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  activePoleTab === idx
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-102"
                    : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {pole.nomCourt}
              </button>
            ))}
          </div>

          {/* Active Tab Card */}
          {(() => {
            const current = polesMetierCabinet[activePoleTab];
            const Icon = current.icon;
            return (
              <div className="bg-slate-950 rounded-3xl border border-slate-800 p-8 md:p-12 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 space-y-5">
                  <div className="inline-block bg-emerald-950 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full border border-emerald-500/30">
                    {current.badge}
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-white">{current.titre}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{current.description}</p>
                  <div className="space-y-2.5 pt-2">
                    {current.pointsForts.map((pt, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-slate-300">
                        <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-4">
                    <Link
                      href={current.link}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md transition"
                    >
                      <span>Tester l'interface en direct</span>
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-slate-900 rounded-2xl border border-slate-800 p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-slate-800">
                    <span className="font-mono text-emerald-400">CABINET 360 • {current.nomCourt.toUpperCase()}</span>
                    <span className="text-[10px] bg-slate-950 px-2.5 py-0.5 rounded text-slate-300 border border-slate-800">
                      Conforme AUDCIF
                    </span>
                  </div>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                    <div className="text-xs font-bold text-white flex items-center justify-between">
                      <span>Statut de Conformité & Bouclage</span>
                      <span className="text-emerald-400">100% Équilibré</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 w-full" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-500 block uppercase">Piste d'Audit (PAF)</span>
                      <span className="font-bold text-white">Traçabilité Totale</span>
                    </div>
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                      <span className="text-[10px] text-slate-500 block uppercase">Contrôle Déontologique</span>
                      <span className="font-bold text-emerald-400">Norme ONECCA</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. SIMULATEUR DE RENTABILITÉ CABINET (Ramp-style)
      ───────────────────────────────────────────────────────────── */}
      <section id="roi" className="py-20 relative">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-br from-slate-900 to-slate-950 rounded-3xl border border-slate-800 p-8 md:p-12 shadow-2xl">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400 block mb-2">
                Simulateur de Rentabilité Cabinet
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Combien d'heures et de chiffre d'affaires libérez-vous chaque mois ?
              </h2>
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
              <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
                <div className="text-xs text-slate-400 uppercase font-semibold mb-1">Heures Libérées par Mois</div>
                <div className="text-3xl sm:text-4xl font-black text-emerald-400">{heuresGagneesMois} heures</div>
                <div className="text-[11px] text-slate-500 mt-1">Équivalent d'un collaborateur à plein temps</div>
              </div>

              <div className="p-6 bg-slate-950 rounded-2xl border border-slate-800">
                <div className="text-xs text-slate-400 uppercase font-semibold mb-1">Valeur de Production Gagnée</div>
                <div className="text-3xl sm:text-4xl font-black text-amber-400">{economieAnnuelleXOF} XOF</div>
                <div className="text-[11px] text-slate-500 mt-1">Calculée sur un coût horaire moyen de 8 500 F</div>
              </div>
            </div>

            <div className="text-center mt-10">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-600/25 transition"
              >
                <span>Accéder à mon espace cabinet</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          7. LES 17 PAYS DU TRAITÉ OHADA
      ───────────────────────────────────────────────────────────── */}
      <section id="ohada" className="py-16 bg-slate-900/30 border-t border-slate-800/60 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-3">
            Déployé & Opérationnel à Travers les 17 États Membres de l'OHADA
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
          8. BANNIÈRE D'ACCÈS FINAL HAUTE CONVERSION
      ───────────────────────────────────────────────────────────── */}
      <section className="py-24 relative overflow-hidden bg-gradient-to-t from-emerald-950/40 via-[#070B14] to-[#070B14] border-t border-slate-800">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-6">
          <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-400 block">
            Prêt à transformer votre cabinet comptable ?
          </span>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Accédez dès maintenant à votre espace professionnel
          </h2>
          <p className="text-sm text-slate-400 max-w-xl mx-auto">
            Connectez-vous pour piloter l'ensemble de vos dossiers, générer vos liasses et équiper vos clients PME avec l'application connectée.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-xl shadow-emerald-600/35 transition-all transform hover:-translate-y-0.5"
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
          9. FOOTER DE CLASSE MONDIALE
      ───────────────────────────────────────────────────────────── */}
      <footer className="py-12 bg-slate-950 border-t border-slate-900 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-black text-sm">
              C
            </div>
            <div>
              <span className="font-bold text-slate-300">CABINET 360</span>
              <span className="text-[10px] text-slate-500 block">L'OS Financier & Comptable Zone OHADA</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[11px]">
            <Link href="/login" className="hover:text-emerald-400 transition-colors">Connexion</Link>
            <Link href="/cockpit" className="hover:text-emerald-400 transition-colors">Cockpit Client</Link>
            <Link href="/plan" className="hover:text-emerald-400 transition-colors">Index des 328 Écrans</Link>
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
