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
  Check,
  Star,
  LayoutGrid,
} from "lucide-react";
import { TOUS_LES_ECRANS } from "@/lib/navigation/routes";

export default function PennylaneInspiredLandingPage() {
  const totalEcrans = TOUS_LES_ECRANS.length;
  // Persona switcher: "cabinet" (Expert-Comptable / CAC) ou "pme" (Dirigeant PME / DAF)
  const [persona, setPersona] = useState<"cabinet" | "pme">("cabinet");

  // Showcases & Tabs
  const [activePoleTab, setActivePoleTab] = useState<number>(0);
  const [workflowMode, setWorkflowMode] = useState<"coproduction" | "delegation">("coproduction");

  // Simulateur ROI Cabinet
  const [dossiersCount, setDossiersCount] = useState<number>(35);
  const heuresGagneesMois = Math.round(dossiersCount * 3.5);
  const economieAnnuelleXOF = (heuresGagneesMois * 12 * 8_500).toLocaleString("fr-FR");

  // Les 7 Pôles d'Excellence du Cabinet d'Expertise Comptable
  const polesMetierCabinet = [
    {
      id: "comptabilite",
      nomCourt: "Comptabilité AUDCIF",
      titre: "Production Comptable & États Financiers SYSCOHADA",
      badge: "Système Normal & SMT",
      icon: FilePieChart,
      description:
        "Génération conforme de la Plaquette Annuelle des Comptes (ISRE 2400) avec attestation de l'expert-comptable, Bilan, Compte de résultat, cascade des SIG et les 36 Notes annexes obligatoires.",
      pointsForts: [
        "Tableau des Flux de Trésorerie (TFT) : équilibre exploitation, investissement et financement",
        "Retraitement Crédit-Bail conforme AUDCIF Art. 37-38 (emprunt équivalent & quote-part)",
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
      description:
        "Conformité fiscale régionale rigoureuse : optimisation du prorata de TVA, liasses fiscales automatisées et certification électronique des factures avec signature QR Code légale.",
      pointsForts: [
        "Facturation Électronique Certifiée : connecteurs e-MECeF (Bénin), F-eDF (Côte d'Ivoire) et e-Facture (Sénégal)",
        "Optimiseur Prorata TVA (Directive 02/98/CM) & prévention des rejets de déduction",
        "Documentation Prix de Transfert (Local File / Master File) conforme OCDE & UEMOA",
        "Scanner fiscal prédictif et assistance documentaire lors des contrôles fiscaux",
      ],
      link: "/fiscalite/facturation-electronique",
    },
    {
      id: "audit-cac",
      nomCourt: "Commissariat aux Comptes",
      titre: "Suite CAC & Audit Forensique Anti-Fraude",
      badge: "Normes Internationales ISA",
      icon: ShieldCheck,
      description:
        "Dossier de révision numérique complet et outillage d'audit légal selon les normes ISA 230, 240, 500 et 505 pour sécuriser l'opinion du Commissaire aux Comptes.",
      pointsForts: [
        "Audit Forensique JET (Journal Entry Testing ISA 240) & détection d'anomalies par loi de Benford",
        "Audit des Conventions Réglementées (Art. 438 AUSCGIE) & cartographie du risque pénal",
        "Circularisation bancaire et tiers automatisée avec suivi des confirmations directes",
        "Générateur des Rapports Général et Spécial du CAC prêts pour l'Assemblée Générale",
      ],
      link: "/audit/forensique-jet",
    },
    {
      id: "juridique",
      nomCourt: "Juridique des Sociétés",
      titre: "Secrétariat Juridique & Actes de Sociétés OHADA",
      badge: "AUSCGIE & AUPSRVE",
      icon: Scale,
      description:
        "Accompagnement juridique permanent : rédaction automatisée des statuts, gestion des PV d'assemblées et surveillance des alertes légales sur capitaux propres.",
      pointsForts: [
        "Simulateur Reconstitution Capitaux Propres & Procédure d'Alerte (Art. 664 & 371 AUSCGIE)",
        "Générateur d'actes juridiques (Statuts SARL/SA, pactes d'associés, cessions, AGOA/AGE)",
        "Recouvrement Judiciaire AUPSRVE : requêtes en injonction de payer et protocoles transactionnels",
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
      description:
        "Gestion unifiée des bulletins de paie et charges sociales conforme aux codes du travail et barèmes fiscaux de chaque État membre de la zone.",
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
      description:
        "Conseil financier à haute valeur ajoutée : évaluation d'entreprise, audit d'acquisition pour fonds d'investissement et montage de dossiers de financement bancaire.",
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
      badge: "Suivi Temps & Honoraires",
      icon: Briefcase,
      description:
        "Mesurez la rentabilité exacte de votre cabinet : suivez le coût de revient de chaque mission, comparez temps budgétés et temps réels et émettez des avenants d'honoraires justifiés.",
      pointsForts: [
        "Valorisation horaire par grade (Associé, Chef de mission, Confirmé, Collaborateur)",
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
    <div className="min-h-screen bg-white text-[#1b1d1c] font-sans antialiased selection:bg-[#00f872] selection:text-[#003d3d]">
      {/* ─────────────────────────────────────────────────────────────
          1. BANDEAU RÉGLEMENTAIRE SUPÉRIEUR (Style Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <div className="bg-[#003d3d] text-white text-xs py-2.5 px-4 text-center font-medium border-b border-[#055757]">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 bg-[#00f872] text-[#003d3d] font-bold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider">
            OHADA 2026
          </span>
          <span>
            Facturation Électronique & Liasses SYSCOHADA : préparez vos dossiers avec la plateforme intégrée conforme UEMOA, CEMAC & ONECCA.
          </span>
          <Link
            href="/plan"
            className="inline-flex items-center gap-1.5 bg-[#00f872]/15 hover:bg-[#00f872] text-[#00f872] hover:text-[#003d3d] border border-[#00f872]/50 font-extrabold text-xs sm:text-sm px-3.5 py-1 rounded-full transition-all ml-1.5"
          >
            <LayoutGrid size={14} />
            <span>Tout Voir ({totalEcrans} écrans) →</span>
          </Link>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. SÉLECTEUR DE PROFIL SUPÉRIEUR (Barre utilitaire blanche Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <div className="border-b border-[#e8e8e8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between">
          {/* Les 2 Onglets de profil (Cabinet vs Entreprise) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPersona("cabinet")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                persona === "cabinet"
                  ? "bg-[#003d3d] text-white shadow-sm"
                  : "text-[#555] hover:text-[#1b1d1c] hover:bg-[#f3f4f6]"
              }`}
            >
              Cabinet expertise comptable & CAC
            </button>

            <button
              type="button"
              onClick={() => setPersona("pme")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                persona === "pme"
                  ? "bg-[#003d3d] text-white shadow-sm"
                  : "text-[#555] hover:text-[#1b1d1c] hover:bg-[#f3f4f6]"
              }`}
            >
              Entreprises, Dirigeants & DAF
            </button>
          </div>

          {/* Lien discret de connexion directe */}
          <div className="flex items-center gap-4 text-xs font-semibold">
            <Link href="/cockpit" className="hidden sm:inline-block text-[#555] hover:text-[#003d3d] transition">
              Espace Client PME
            </Link>
            <Link
              href="/login"
              className="text-[#003d3d] hover:underline font-bold flex items-center gap-1"
            >
              <Lock size={12} />
              <span>Se connecter</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. NAVIGATION FLOTTANTE VERTE SAPIN (Pilule Pennylane `#003d3d`)
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-3 z-50 px-4 sm:px-6 lg:px-8 mt-2">
        <div className="max-w-7xl mx-auto bg-[#003d3d] text-white rounded-full px-5 py-3 shadow-xl flex items-center justify-between border border-[#055757]">
          {/* Logo Cabinet 360 */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-full bg-[#00f872] text-[#003d3d] flex items-center justify-center font-extrabold text-sm shadow-sm">
              C
            </div>
            <div className="flex items-baseline gap-1">
              <span className="font-extrabold tracking-tight text-white text-base">CABINET</span>
              <span className="font-extrabold text-[#00f872] text-base">360</span>
            </div>
          </Link>

          {/* Menus de navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-xs font-medium text-slate-200">
            <a href="#poles-expertise" className="hover:text-[#00f872] transition-colors">
              Les 7 Pôles Métier
            </a>
            <a href="#collaboration-pme" className="hover:text-[#00f872] transition-colors">
              Passerelle Cabinet ⇄ PME
            </a>
            <a href="#bento-fonctionnalites" className="hover:text-[#00f872] transition-colors">
              Fonctionnalités
            </a>
            <a href="#roi" className="hover:text-[#00f872] transition-colors">
              Rentabilité
            </a>
            <a href="#ohada" className="hover:text-[#00f872] transition-colors">
              17 Pays OHADA
            </a>
          </nav>

          {/* Actions & Bouton CTA Vert Néon */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center text-xs font-semibold text-white px-3 py-1.5 rounded-full hover:bg-white/10 transition"
            >
              Connexion
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold text-[#003d3d] bg-[#00f872] hover:bg-[#05e56d] transition-all transform hover:scale-102 shadow-sm"
            >
              <span>Accéder à la plateforme</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          4. HERO SECTION PENNYLANE EN 2 COLONNES (Style Visuel 100% Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <section className="pt-12 pb-20 md:pt-16 md:pb-24 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* COLONNE GAUCHE (60%) : Accroche, Proposition de Valeur & CTAs */}
            <div className="lg:col-span-7 space-y-6">
              {/* Badge d'autorité social proof */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f4f7f6] border border-[#e2e8e5] text-[#003d3d] text-xs font-semibold">
                <span className="flex items-center gap-0.5 text-amber-500">
                  <Star size={13} fill="currentColor" />
                  <Star size={13} fill="currentColor" />
                  <Star size={13} fill="currentColor" />
                  <Star size={13} fill="currentColor" />
                  <Star size={13} fill="currentColor" />
                </span>
                <span className="font-bold">4,9 / 5</span>
                <span className="text-[#888]">•</span>
                <span>Conforme Ordre ONECCA & Normes ISA / AUDCIF</span>
              </div>

              {/* Titre dynamique selon le profil sélectionné */}
              {persona === "cabinet" ? (
                <div className="space-y-4 animate-fade-in">
                  <h1 className="text-3xl sm:text-5xl font-extrabold text-[#003d3d] tracking-tight leading-[1.12]">
                    Automatisez la tenue, bouclez vos liasses SYSCOHADA et{" "}
                    <span className="text-[#00a854] underline decoration-[#00f872] decoration-4 underline-offset-6">
                      pilotez la marge de vos missions.
                    </span>
                  </h1>

                  <p className="text-base text-[#555] leading-relaxed max-w-xl">
                    L'outil tout-en-un conçu pour les cabinets d'expertise comptable et de commissariat aux comptes : saisie en lot accélérée, cut-off automatique avec extournes N+1, rapprochement bancaire et Mobile Money fiabilisé à 98%.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 animate-fade-in">
                  <h1 className="text-3xl sm:text-5xl font-extrabold text-[#003d3d] tracking-tight leading-[1.12]">
                    Votre trésorerie en direct, vos reçus envoyés par WhatsApp et{" "}
                    <span className="text-[#00a854] underline decoration-[#00f872] decoration-4 underline-offset-6">
                      vos paiements Mobile Money en 1 clic.
                    </span>
                  </h1>

                  <p className="text-base text-[#555] leading-relaxed max-w-xl">
                    Zéro jargon comptable : votre expert-comptable vous transmet une URL personnalisée permettant d'installer votre application sur PC ou mobile, ou vous permet de transmettre simplement vos factures et tickets par WhatsApp.
                  </p>
                </div>
              )}

              {/* Boutons d'action style Pennylane */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-sm sm:text-base font-extrabold text-[#003d3d] bg-[#00f872] hover:bg-[#05e56d] shadow-lg shadow-[#00f872]/25 transition-all transform hover:-translate-y-0.5"
                >
                  <span>Démarrer maintenant</span>
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/plan"
                  className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full text-sm sm:text-base font-extrabold text-white bg-[#003d3d] hover:bg-[#055757] border-2 border-[#003d3d] shadow-xl shadow-[#003d3d]/20 transition-all transform hover:-translate-y-0.5"
                  style={{ color: "#ffffff" }}
                >
                  <LayoutGrid size={18} className="text-[#00f872]" />
                  <span>Tout Voir ({totalEcrans} écrans)</span>
                  <ArrowRight size={16} className="text-[#00f872]" />
                </Link>
              </div>

              {/* Réassurance sous les boutons */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#6b7280] pt-1">
                <span className="flex items-center gap-1.5">
                  <Check size={14} className="text-[#00a854]" />
                  Déploiement immédiat
                </span>
                <span className="flex items-center gap-1.5">
                  <Check size={14} className="text-[#00a854]" />
                  Sans engagement
                </span>
                <span className="flex items-center gap-1.5">
                  <Check size={14} className="text-[#00a854]" />
                  17 États OHADA
                </span>
              </div>
            </div>

            {/* COLONNE DROITE (50%) : Composition Visuelle Produit Style Pennylane */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                {/* Carte Principale : Synthèse Financière & Clôture */}
                <div className="bg-[#f8f9fa] rounded-3xl p-6 border border-[#e5e7eb] shadow-xl space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-[#e5e7eb]">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#003d3d] text-[#00f872] flex items-center justify-center font-bold text-xs">
                        C
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#003d3d]">CABINET 360 • SUITE EXPERT</div>
                        <div className="text-[10px] text-[#888]">Système Normal SYSCOHADA</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#f0fdf4] text-[#00a854] border border-[#bbf7d0]">
                      100% Équilibré
                    </span>
                  </div>

                  {/* Indicateurs clés type Dashboard Pennylane */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3.5 rounded-2xl border border-[#e5e7eb]">
                      <span className="text-[10px] font-semibold text-[#888] block uppercase">Trésorerie Réconciliée</span>
                      <span className="text-lg font-extrabold text-[#003d3d] font-mono">48 500 000 F</span>
                      <span className="text-[10px] text-[#00a854] font-medium block mt-0.5">● Banque & Wave lettrés à 98%</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-[#e5e7eb]">
                      <span className="text-[10px] font-semibold text-[#888] block uppercase">Résultat Prévisionnel</span>
                      <span className="text-lg font-extrabold text-[#00a854] font-mono">+84 620 000 F</span>
                      <span className="text-[10px] text-[#666] font-medium block mt-0.5">Après IS & provisions</span>
                    </div>
                  </div>

                  {/* Mini-liste d'opérations collaboratives directes */}
                  <div className="space-y-2 pt-1">
                    <div className="bg-white p-3 rounded-xl border border-[#e5e7eb] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#f0fdf4] text-[#00a854] flex items-center justify-center">
                          <CheckCircle2 size={15} />
                        </div>
                        <div>
                          <div className="font-bold text-[#003d3d]">Facture e-MECeF avec QR Code</div>
                          <div className="text-[10px] text-[#888]">Transmission DGI validée</div>
                        </div>
                      </div>
                      <span className="font-bold text-[#003d3d] font-mono text-[11px]">8 450 000 F</span>
                    </div>

                    <div className="bg-white p-3 rounded-xl border border-[#e5e7eb] flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#e0f2fe] text-[#0284c7] flex items-center justify-center">
                          <MessageCircle size={15} />
                        </div>
                        <div>
                          <div className="font-bold text-[#003d3d]">Reçu WhatsApp numérisé</div>
                          <div className="text-[10px] text-[#888]">Ticket carburant ➔ Débit 606100</div>
                        </div>
                      </div>
                      <span className="font-bold text-[#00a854] font-mono text-[11px]">45 000 F</span>
                    </div>
                  </div>
                </div>

                {/* Badge Flottant "Marge Cabinet" type Pennylane */}
                <div className="absolute -bottom-5 -left-4 bg-[#003d3d] text-white p-3.5 rounded-2xl shadow-xl border border-[#055757] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#00f872] text-[#003d3d] flex items-center justify-center font-extrabold">
                    <TrendingUp size={18} />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-300 uppercase font-semibold">Rentabilité Mission</div>
                    <div className="text-sm font-extrabold text-[#00f872]">68,4% de marge brute</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bandeau de réassurance / Logos des 17 pays OHADA sous le Hero */}
          <div className="pt-16 mt-16 border-t border-[#e8e8e8] text-center">
            <p className="text-xs font-semibold text-[#888] uppercase tracking-wider mb-6">
              La plateforme unifiée adoptée à travers les 17 États membres de la zone OHADA
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs font-semibold text-[#444]">
              <span className="flex items-center gap-1.5">🇸🇳 Sénégal (Dakar)</span>
              <span className="flex items-center gap-1.5">🇨🇮 Côte d'Ivoire (Abidjan)</span>
              <span className="flex items-center gap-1.5">🇨🇲 Cameroun (Douala)</span>
              <span className="flex items-center gap-1.5">🇧🇯 Bénin (Cotonou)</span>
              <span className="flex items-center gap-1.5">🇹🇬 Togo (Lomé)</span>
              <span className="flex items-center gap-1.5">🇬🇦 Gabon (Libreville)</span>
              <span className="flex items-center gap-1.5">🇨🇩 RDC (Kinshasa)</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. BANNIÈRE FACTURATION ÉLECTRONIQUE (Grand Bloc Vert Sapin `#003d3d`)
      ───────────────────────────────────────────────────────────── */}
      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#003d3d] text-white rounded-3xl p-8 md:p-12 border border-[#055757] relative overflow-hidden shadow-xl">
            <div className="max-w-3xl space-y-5">
              <span className="inline-block bg-[#00f872] text-[#003d3d] text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                Réglementation Régionale DGI
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                Passez à la Facturation Électronique avec Cabinet 360
              </h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                Anticipez la conformité fiscale dans tous les États de la zone : émission avec signature électronique, intégration des connecteurs officiels (e-MECeF Bénin, F-eDF Côte d'Ivoire, e-Facture Sénégal) et archivage à valeur probante.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200 bg-[#002f2f] p-3 rounded-xl border border-[#064e4e]">
                  <CheckCircle2 size={16} className="text-[#00f872] flex-shrink-0" />
                  <span>Connecteurs DGI natifs certifiés</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200 bg-[#002f2f] p-3 rounded-xl border border-[#064e4e]">
                  <CheckCircle2 size={16} className="text-[#00f872] flex-shrink-0" />
                  <span>Signature QR Code automatique</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-200 bg-[#002f2f] p-3 rounded-xl border border-[#064e4e]">
                  <CheckCircle2 size={16} className="text-[#00f872] flex-shrink-0" />
                  <span>Inclus dans tous les plans du cabinet</span>
                </div>
              </div>

              <div className="pt-4">
                <Link
                  href="/fiscalite/facturation-electronique"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs font-extrabold text-[#003d3d] bg-[#00f872] hover:bg-[#05e56d] transition"
                >
                  <span>Découvrir le module Facturation Électronique</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. BENTO GRID DE FONCTIONNALITÉS (Inspirée de la Bento Grid Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <section id="bento-fonctionnalites" className="py-20 bg-[#faf9f6] border-y border-[#e8e8e8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00a854] block mb-2">
              Suite Tout-en-Un
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#003d3d] tracking-tight">
              Tous vos outils comptables et financiers réunis au même endroit
            </h2>
            <p className="text-sm text-[#555] mt-2">
              Une plateforme unifiée qui couvre l'intégralité du travail de l'expert-comptable, de l'auditeur et du dirigeant d'entreprise.
            </p>
          </div>

          {/* Grille Bento 6 Cartes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Bento Card 1 : Production Comptable */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <FilePieChart size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Production & Liasses SYSCOHADA</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Plaquette Annuelle conforme ISRE 2400 avec attestation de l'expert-comptable, Bilan, Compte de résultat, cascade des SIG et les 36 Notes annexes en Système Normal et SMT.
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Tableau des Flux de Trésorerie (TFT) équilibré</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Audit Cut-Off & extournes d'inventaire au 01/01</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/reporting/plaquette-annuelle" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            {/* Bento Card 2 : Facturation Électronique & DGI */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <QrCode size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Facturation & Fiscalité Régionale</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Émission de factures certifiées QR Code, connecteurs e-MECeF / F-eDF / e-Facture, optimiseur de prorata de TVA (Directive 02/98/CM) et liasses fiscales régionales.
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Génération de QR Codes fiscaux DGI</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Prévention des rejets de déduction TVA</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/fiscalite/facturation-electronique" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            {/* Bento Card 3 : Trésorerie & Mobile Money */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <Smartphone size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Trésorerie & Mobile Money</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Rapprochement bancaire à 98% : intégration directe des relevés bancaires (format BRS) et des comptes Mobile Money (Wave Business, Orange Money Pro, MTN).
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Relances impayés avec lien de paiement 1 clic</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Solde unifié banque + Mobile Money en direct</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/banque/rapprochement-zero-touch" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            {/* Bento Card 4 : Commissariat aux Comptes */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <ShieldCheck size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Suite CAC & Audit Légal ISA</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Dossier de travail numérique conforme ISA 230, Journal Entry Testing (JET ISA 240) avec loi de Benford, circularisation bancaire et contrôle des conventions réglementées.
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Détection forensique des écritures atypiques</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Rapports Général et Spécial prêts pour l'AG</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/audit/forensique-jet" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            {/* Bento Card 5 : Juridique des Sociétés OHADA */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <Scale size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Secrétariat Juridique AUSCGIE</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Rédaction automatisée des statuts, gestion des PV d'AG, registre des bénéficiaires effectifs (RBE LCB-FT) et simulateur de reconstitution des capitaux propres (Art. 664).
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Alertes légales sur capitaux propres &lt; 50%</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Recouvrement judiciaire AUPSRVE (Injonctions)</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/legal/reconstitution-capitaux-propres" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>

            {/* Bento Card 6 : Practice Management */}
            <div className="bg-white p-7 rounded-3xl border border-[#e5e7eb] shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                  <Briefcase size={24} />
                </div>
                <h3 className="text-lg font-bold text-[#003d3d]">Practice Management & Marges</h3>
                <p className="text-xs text-[#555] leading-relaxed">
                  Pilotez la rentabilité de votre cabinet : valorisation des temps passés par grade, suivi de la marge brute par dossier et génération de lettres d'avenant d'honoraires.
                </p>
                <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Taux horaire effectif par mission en direct</span>
                  </div>
                  <div className="text-[11px] text-[#333] flex items-center gap-1.5">
                    <Check size={13} className="text-[#00a854]" />
                    <span>Alerte automatique sur dérive d'heures (&gt;15%)</span>
                  </div>
                </div>
              </div>
              <div className="pt-6">
                <Link href="/cabinet/rentabilite-missions" className="text-xs font-bold text-[#00a854] hover:underline flex items-center gap-1">
                  <span>En savoir plus</span>
                  <ArrowRight size={12} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          7. SECTION CLÉ : LA PASSERELLE CABINET ⇄ PME
      ───────────────────────────────────────────────────────────── */}
      <section id="collaboration-pme" className="py-20 bg-white border-b border-[#e8e8e8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00a854] block mb-2">
              Une Source de Vérité Unique
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#003d3d] tracking-tight">
              Comment le Cabinet Connecte & Équipe ses Clients PME
            </h2>
            <p className="text-sm text-[#555] mt-2">
              Le cabinet d'expertise comptable génère une URL personnalisée permettant d'installer l'application sur le poste du client ou propose la délégation par simple envoi de photos.
            </p>
          </div>

          {/* Les 3 temps du parcours collaboratif */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            <div className="bg-[#f8f9fa] p-6 rounded-3xl border border-[#e5e7eb]">
              <div className="w-10 h-10 rounded-full bg-[#003d3d] text-[#00f872] flex items-center justify-center font-extrabold text-sm mb-4">
                1
              </div>
              <h3 className="text-base font-bold text-[#003d3d] mb-2">Le Cabinet Génère l'URL Client</h3>
              <p className="text-xs text-[#555] leading-relaxed">
                L'expert paramètre les droits personnalisés depuis son espace : émission de factures, suivi de solde bancaire ou simple boîte de dépôt de pièces justificatives.
              </p>
            </div>

            <div className="bg-[#f8f9fa] p-6 rounded-3xl border border-[#e5e7eb]">
              <div className="w-10 h-10 rounded-full bg-[#003d3d] text-[#00f872] flex items-center justify-center font-extrabold text-sm mb-4">
                2
              </div>
              <h3 className="text-base font-bold text-[#003d3d] mb-2">La PME Installe l'App ou WhatsApp</h3>
              <p className="text-xs text-[#555] leading-relaxed">
                Le client clique sur son lien pour installer l'application en 1 clic (PWA) sur ordinateur/smartphone, ou dialogue directement avec le bot WhatsApp du cabinet.
              </p>
            </div>

            <div className="bg-[#f8f9fa] p-6 rounded-3xl border border-[#e5e7eb]">
              <div className="w-10 h-10 rounded-full bg-[#003d3d] text-[#00f872] flex items-center justify-center font-extrabold text-sm mb-4">
                3
              </div>
              <h3 className="text-base font-bold text-[#003d3d] mb-2">Alimentation Directe du Grand Livre</h3>
              <p className="text-xs text-[#555] leading-relaxed">
                Toutes les opérations et pièces collectées sont automatiquement pré-ventilées dans les comptes SYSCOHADA pour révision rapide par le cabinet.
              </p>
            </div>
          </div>

          {/* Sélecteur de Mode Collaboratif (Co-production vs WhatsApp) */}
          <div className="bg-[#f8f9fa] rounded-3xl border border-[#e5e7eb] p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#e5e7eb] mb-6">
              <div>
                <span className="text-xs font-bold text-[#6b7280] uppercase tracking-wide">
                  Deux modes au choix selon la maturité de l'entreprise :
                </span>
                <h4 className="text-lg font-bold text-[#003d3d] mt-0.5">
                  {workflowMode === "coproduction"
                    ? "Option A : Mode Co-Production (PME Autonome sur l'application installée)"
                    : "Option B : Mode Délégation Totale (La PME envoie ses reçus par WhatsApp)"}
                </h4>
              </div>

              <div className="flex items-center gap-2 bg-white p-1 rounded-full border border-[#d1d5db] shadow-sm">
                <button
                  type="button"
                  onClick={() => setWorkflowMode("coproduction")}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                    workflowMode === "coproduction"
                      ? "bg-[#003d3d] text-white shadow-sm"
                      : "text-[#555] hover:text-[#1b1d1c]"
                  }`}
                >
                  <Monitor size={13} className="inline mr-1.5" />
                  Option A : Co-Production PWA
                </button>

                <button
                  type="button"
                  onClick={() => setWorkflowMode("delegation")}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition ${
                    workflowMode === "delegation"
                      ? "bg-[#003d3d] text-white shadow-sm"
                      : "text-[#555] hover:text-[#1b1d1c]"
                  }`}
                >
                  <MessageCircle size={13} className="inline mr-1.5" />
                  Option B : Délégation WhatsApp
                </button>
              </div>
            </div>

            {/* Contenu du mode choisi */}
            {workflowMode === "coproduction" ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-[#003d3d]">
                    Pour les entreprises structurées souhaitant émettre des factures et piloter leur cash
                  </h3>
                  <p className="text-xs sm:text-sm text-[#555] leading-relaxed">
                    Grâce au lien généré par le cabinet, le dirigeant et son équipe émettent des devis, génèrent des factures avec QR Code fiscal, relancent leurs clients par Mobile Money et consultent leur position bancaire sans risque de modifier la comptabilité de l'expert.
                  </p>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Émission de factures certifiées conformes aux normes DGI régionales</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Passerelle Wave Business et Orange Money Pro pour encaissement direct</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Transmission en 1 clic vers les journaux de vente et trésorerie du cabinet</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-[#e5e7eb] shadow-sm space-y-3 text-xs">
                  <div className="flex justify-between items-center text-[#6b7280] pb-2 border-b border-[#f3f4f6]">
                    <span className="font-bold text-[#003d3d]">SYNCHRONISATION CLIENT ➔ CABINET</span>
                    <span className="text-[#00a854] font-bold">● Flux Direct Sécurisé</span>
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-xl border border-[#e5e7eb] flex justify-between items-center">
                    <div>
                      <div className="font-bold text-[#003d3d]">Facture Vente FAC-2025-104</div>
                      <div className="text-[11px] text-[#6b7280]">Sté Générale de Commerce • QR Code Validé</div>
                    </div>
                    <span className="font-bold font-mono text-[#003d3d]">8 450 000 XOF</span>
                  </div>
                  <div className="p-3 bg-[#f8f9fa] rounded-xl border border-[#e5e7eb] flex justify-between items-center">
                    <div>
                      <div className="font-bold text-[#003d3d]">Règlement Reçu Wave Business</div>
                      <div className="text-[11px] text-[#6b7280]">Lettrage automatique sur facture FAC-2025-098</div>
                    </div>
                    <span className="font-bold font-mono text-[#00a854]">+3 200 000 XOF</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-[#003d3d]">
                    Pour les commerçants et dirigeants de terrain : zéro saisie manuelle
                  </h3>
                  <p className="text-xs sm:text-sm text-[#555] leading-relaxed">
                    Aucune formation nécessaire : le client prend en photo chaque ticket de caisse, facture de carburant ou note de frais et l'envoie sur le numéro WhatsApp du cabinet. Le moteur OCR extrait immédiatement le fournisseur, le NIF, la TVA et pré-génère l'écriture comptable.
                  </p>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Extraction automatique des montants TTC, TVA et NIF fournisseur</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Proposition automatique du compte de charge SYSCOHADA (classe 6)</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#333]">
                      <CheckCircle2 size={15} className="text-[#00a854]" />
                      <span>Validation en lot par le collaborateur du cabinet en quelques secondes</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-[#e5e7eb] shadow-sm space-y-3 text-xs">
                  <div className="flex justify-between items-center text-[#6b7280] pb-2 border-b border-[#f3f4f6]">
                    <span className="font-bold text-[#003d3d]">WHATSAPP OFFICIEL DU CABINET</span>
                    <span className="text-[#00a854] font-bold">● Reçu il y a 3 min</span>
                  </div>
                  <div className="p-3 bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl space-y-1.5">
                    <div className="font-bold text-[#14532d]">📷 Reçu Reçu : Recu_Fournitures_Bureau.jpg</div>
                    <div className="text-[11px] text-[#333]">
                      Montant : 125 000 XOF • Fournisseur : Papeterie Centrale • NIF : 00294184
                    </div>
                    <div className="text-[11px] text-[#15803d] font-mono font-bold pt-0.5">
                      ✓ Écriture proposée : D 605100 (105 932 F) / D 445200 (19 068 F) / C 571100 (125 000 F)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          8. LES 7 PÔLES D'EXCELLENCE DU CABINET D'EXPERTISE COMPTABLE
      ───────────────────────────────────────────────────────────── */}
      <section id="poles-expertise" className="py-20 bg-[#faf9f6] border-b border-[#e8e8e8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#00a854] block mb-2">
              L'Ensemble des Lignes de Service
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#003d3d] tracking-tight">
              Bien Plus Qu'un Outil de Tenue : Les 7 Métiers du Cabinet
            </h2>
            <p className="text-sm text-[#555] mt-2">
              Cabinet 360 équipe votre cabinet sur toute la chaîne de valeur : comptabilité, fiscalité, audit légal, juridique, paie, corporate finance et gestion interne.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {polesMetierCabinet.map((pole) => {
              const Icon = pole.icon;
              return (
                <div
                  key={pole.id}
                  className="bg-white rounded-3xl border border-[#e5e7eb] p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-11 h-11 rounded-2xl bg-[#f0fdf4] text-[#00a854] flex items-center justify-center font-bold">
                        <Icon size={22} />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-[#f4f7f6] text-[#003d3d] border border-[#e2e8e5]">
                        {pole.badge}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#003d3d]">
                      {pole.titre}
                    </h3>

                    <p className="text-xs text-[#555] leading-relaxed">
                      {pole.description}
                    </p>

                    <div className="space-y-1.5 pt-2 border-t border-[#f3f4f6]">
                      {pole.pointsForts.map((pt, i) => (
                        <div key={i} className="flex items-start gap-2 text-[11px] text-[#333]">
                          <CheckCircle2 size={13} className="text-[#00a854] flex-shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <Link
                      href={pole.link}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00a854] hover:text-[#003d3d] transition"
                    >
                      <span>Consulter le module {pole.nomCourt}</span>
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
          9. SIMULATEUR DE RENTABILITÉ CABINET (Calculateur de Gains)
      ───────────────────────────────────────────────────────────── */}
      <section id="roi" className="py-20 bg-white border-b border-[#e8e8e8]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#f8f9fa] rounded-3xl border border-[#e5e7eb] p-8 md:p-12 shadow-sm">
            <div className="text-center max-w-xl mx-auto mb-8">
              <span className="text-xs font-bold uppercase tracking-wider text-[#00a854] block mb-1">
                Calculateur de Rentabilité Cabinet
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#003d3d]">
                Combien d'heures et de marge libérez-vous chaque mois ?
              </h2>
            </div>

            {/* Curseur de dossiers */}
            <div className="max-w-md mx-auto mb-8 space-y-3">
              <div className="flex justify-between text-xs font-semibold text-[#333]">
                <span>Portefeuille de dossiers suivis par le cabinet :</span>
                <span className="font-extrabold text-[#003d3d] font-mono text-sm">{dossiersCount} dossiers</span>
              </div>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={dossiersCount}
                onChange={(e) => setDossiersCount(Number(e.target.value))}
                className="w-full accent-[#00a854] bg-[#e5e7eb] h-2.5 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-[#6b7280] font-mono">
                <span>10 dossiers</span>
                <span>75 dossiers</span>
                <span>150 dossiers</span>
              </div>
            </div>

            {/* Résultats chiffrés */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto text-center">
              <div className="p-5 bg-white rounded-2xl border border-[#e5e7eb] shadow-sm">
                <div className="text-xs text-[#6b7280] uppercase font-semibold mb-1">Temps Économisé par Mois</div>
                <div className="text-3xl font-extrabold text-[#003d3d] font-mono">{heuresGagneesMois} heures</div>
                <div className="text-[11px] text-[#6b7280] mt-1">Équivalent d'un collaborateur à plein temps</div>
              </div>

              <div className="p-5 bg-white rounded-2xl border border-[#e5e7eb] shadow-sm">
                <div className="text-xs text-[#6b7280] uppercase font-semibold mb-1">Valorisation Annuelle Estimée</div>
                <div className="text-3xl font-extrabold text-[#00a854] font-mono">{economieAnnuelleXOF} XOF</div>
                <div className="text-[11px] text-[#6b7280] mt-1">Calculée sur un coût moyen de 8 500 F/h</div>
              </div>
            </div>

            <div className="text-center mt-8">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-xs font-extrabold text-[#003d3d] bg-[#00f872] hover:bg-[#05e56d] shadow-sm transition"
              >
                <span>Accéder à mon espace cabinet</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          10. LES 17 ÉTATS DU TRAITÉ OHADA
      ───────────────────────────────────────────────────────────── */}
      <section id="ohada" className="py-16 bg-[#faf9f6] border-b border-[#e8e8e8] text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6b7280] block mb-2">
            Périmètre d'Application Régionale
          </span>
          <h3 className="text-lg font-bold text-[#003d3d] mb-6">
            Déployé et Opérationnel à Travers les 17 États Membres de l'OHADA
          </h3>

          <div className="flex flex-wrap justify-center gap-2.5 max-w-4xl mx-auto">
            {paysOhada.map((p, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#e5e7eb] text-xs font-semibold text-[#003d3d] shadow-sm"
              >
                <span>{p.drapeau}</span>
                <span>{p.nom}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          11. BANNIÈRE D'ACCÈS FINAL (Style Vert Sapin & Vert Néon Pennylane)
      ───────────────────────────────────────────────────────────── */}
      <section className="py-20 bg-white text-center">
        <div className="max-w-4xl mx-auto px-4">
          <div className="bg-[#003d3d] text-white rounded-3xl p-10 md:p-14 border border-[#055757] shadow-xl space-y-6">
            <span className="inline-block bg-[#00f872] text-[#003d3d] text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
              Prêt à moderniser votre cabinet ?
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              Accédez dès aujourd'hui à la plateforme Cabinet 360
            </h2>
            <p className="text-sm text-slate-200 max-w-xl mx-auto leading-relaxed">
              Connectez-vous pour piloter l'ensemble de vos dossiers, générer vos liasses SYSCOHADA et équiper vos clients PME avec l'application collaborative.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-full text-sm sm:text-base font-extrabold text-[#003d3d] bg-[#00f872] hover:bg-[#05e56d] shadow-md transition"
              >
                <Lock size={15} />
                <span>Se Connecter au Cabinet 360</span>
                <ArrowRight size={15} />
              </Link>

              <Link
                href="/plan"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full text-sm sm:text-base font-extrabold text-white bg-white/15 hover:bg-[#00f872] hover:text-[#003d3d] border-2 border-[#00f872]/60 shadow-lg transition-all"
              >
                <LayoutGrid size={18} />
                <span>Tout Voir — {totalEcrans} Écrans</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          12. FOOTER OFFICIEL VERT SAPIN (Style Pennylane `#003d3d`)
      ───────────────────────────────────────────────────────────── */}
      <footer className="py-14 bg-[#003d3d] border-t border-[#055757] text-slate-300 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[#055757]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#00f872] text-[#003d3d] flex items-center justify-center font-extrabold text-base">
                C
              </div>
              <div>
                <span className="font-extrabold text-white text-base">CABINET 360</span>
                <span className="text-[11px] text-[#a0c4be] block">L'OS Financier & Comptable Zone OHADA</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
              <Link href="/login" className="hover:text-[#00f872] transition-colors">Connexion</Link>
              <Link href="/cockpit" className="hover:text-[#00f872] transition-colors">Espace Client PME</Link>
              <Link href="/plan" className="hover:text-[#00f872] transition-colors font-bold">Tout Voir ({totalEcrans} écrans)</Link>
              <Link href="/documentation" className="hover:text-[#00f872] transition-colors">Documentation Normative</Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#80a8a0]">
            <div>
              © {new Date().getFullYear()} Cabinet 360 • Conforme AUDCIF, Normes ISA, AUSCGIE & Directives UEMOA/CEMAC
            </div>
            <div>
              Développé pour l'Ordre National des Experts-Comptables et Comptables Agréés (ONECCA)
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
