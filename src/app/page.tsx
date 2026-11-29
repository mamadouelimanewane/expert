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
  Search,
  Filter,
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

  // Les 7 Pôles d'Excellence du Cabinet d'Expertise Comptable
  const polesMetierCabinet = [
    {
      id: "comptabilite",
      nomCourt: "Comptabilité AUDCIF",
      titre: "Production Comptable & États Financiers SYSCOHADA",
      badge: "Système Normal & SMT",
      icon: FilePieChart,
      accentColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
      description:
        "Génération conforme de la Plaquette Annuelle des Comptes au format institutionnel (ISRE 2400) avec attestation de l'expert-comptable, Bilan, Compte de résultat, cascade des SIG et les 36 Notes annexes obligatoires.",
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
      accentColor: "bg-teal-50 text-teal-700 border-teal-200",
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
      accentColor: "bg-blue-50 text-blue-700 border-blue-200",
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
      accentColor: "bg-amber-50 text-amber-700 border-amber-200",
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
      accentColor: "bg-purple-50 text-purple-700 border-purple-200",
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
      accentColor: "bg-emerald-50 text-emerald-800 border-emerald-200",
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
      accentColor: "bg-sky-50 text-sky-700 border-sky-200",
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
    <div className="min-h-screen bg-white text-slate-800 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* ─────────────────────────────────────────────────────────────
          1. HEADER SOBRE & INSTITUTIONNEL
      ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center font-bold text-xl shadow-sm border border-slate-800">
              C
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-1.5">
                <span>CABINET</span>
                <span className="text-emerald-700 font-extrabold">360</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium tracking-wide uppercase block -mt-0.5">
                Plateforme Financière & Comptable OHADA
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center gap-8 text-xs font-semibold text-slate-600">
            <a href="#poles-expertise" className="hover:text-emerald-700 transition-colors">
              Les 7 Pôles Cabinet
            </a>
            <a href="#collaboration-pme" className="hover:text-emerald-700 transition-colors">
              Passerelle Cabinet ⇄ PME
            </a>
            <a href="#interface-apercu" className="hover:text-emerald-700 transition-colors">
              Aperçu Logiciel
            </a>
            <a href="#roi" className="hover:text-emerald-700 transition-colors">
              Rentabilité
            </a>
            <a href="#ohada" className="hover:text-emerald-700 transition-colors">
              17 Pays OHADA
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <Link
              href="/cockpit"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 transition"
            >
              <span>Accès Espace Client</span>
            </Link>

            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-sm transition"
            >
              <Lock size={13} className="text-emerald-400" />
              <span>Se Connecter</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          2. HERO SECTION SOBRE & POSITIONNEMENT DÉONTOLOGIQUE
      ───────────────────────────────────────────────────────────── */}
      <section className="pt-12 pb-16 md:pt-16 md:pb-20 bg-gradient-to-b from-slate-50 via-white to-slate-50/60 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge institutionnel discret */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium mb-8">
            <ShieldCheck size={14} className="text-emerald-600" />
            <span>Environnement Professionnel Conforme aux Normes ISA, AUDCIF & Pratiques ONECCA</span>
          </div>

          {/* Segmented Persona Switcher sobre */}
          <div className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-300/80 max-w-xl mx-auto mb-10 w-full sm:w-auto shadow-inner">
            <button
              type="button"
              onClick={() => setPersona("cabinet")}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                persona === "cabinet"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Briefcase size={14} className={persona === "cabinet" ? "text-emerald-700" : "text-slate-500"} />
              <span>Pour les Cabinets d'Expertise Comptable & CAC</span>
            </button>

            <button
              type="button"
              onClick={() => setPersona("pme")}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                persona === "pme"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 size={14} className={persona === "pme" ? "text-teal-700" : "text-slate-500"} />
              <span>Pour les Dirigeants de PME & Directeurs Financiers</span>
            </button>
          </div>

          {/* CONTENU DU PERSONA ACTIF */}
          {persona === "cabinet" ? (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Titre sobre, sans typographie géante publicitaire */}
              <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-extrabold text-slate-900 tracking-tight leading-snug">
                Automatisez la tenue, bouclez vos liasses SYSCOHADA et{" "}
                <span className="text-emerald-700 underline decoration-emerald-200 decoration-4 underline-offset-4">
                  pilotez la marge de vos missions.
                </span>
              </h1>

              {/* Texte explicatif équilibré et rigoureux */}
              <p className="text-base sm:text-lg text-slate-600 max-w-3xl mx-auto leading-relaxed">
                Une infrastructure technique conçue pour les professionnels de l'expertise comptable et du commissariat aux comptes : saisie par lots optimisée, révision avec contrôle du cut-off et extournes N+1, rapprochement bancaire et Mobile Money fiabilisé à 98%, dans le strict respect de la déontologie ONECCA.
              </p>

              {/* Boutons d'action sobres */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 shadow-sm transition"
                >
                  <Lock size={14} />
                  <span>Accéder à l'Espace Cabinet</span>
                  <ArrowRight size={14} />
                </Link>

                <a
                  href="#poles-expertise"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm transition"
                >
                  <span>Consulter le détail des 7 Pôles</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Titre Dirigeant PME sobre */}
              <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-extrabold text-slate-900 tracking-tight leading-snug">
                Votre trésorerie en direct, vos reçus envoyés par WhatsApp et{" "}
                <span className="text-teal-700 underline decoration-teal-200 decoration-4 underline-offset-4">
                  vos paiements Mobile Money en 1 clic.
                </span>
              </h1>

              {/* Texte explicatif PME */}
              <p className="text-base sm:text-lg text-slate-600 max-w-3xl mx-auto leading-relaxed">
                Zéro jargon comptable : votre cabinet d'expertise comptable vous transmet une URL sécurisée permettant d'installer votre espace de gestion sur PC ou mobile, ou vous permet de transmettre simplement vos pièces justificatives via WhatsApp.
              </p>

              {/* Boutons d'action PME */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <Link
                  href="/cockpit"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 shadow-sm transition"
                >
                  <Monitor size={14} />
                  <span>Consulter le Cockpit de Gestion PME</span>
                  <ArrowRight size={14} />
                </Link>

                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm transition"
                >
                  <Lock size={14} />
                  <span>Connexion Portail Client</span>
                </Link>
              </div>
            </div>
          )}

          {/* Baromètre factuel / Indicateurs clés (Light cards sobres) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto pt-10 mt-10 border-t border-slate-200 text-left">
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="text-2xl font-bold text-slate-900">328</div>
              <div className="text-xs font-semibold text-slate-700">Écrans Métier Intégrés</div>
              <div className="text-[11px] text-slate-500 mt-0.5">94 sections de production</div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="text-2xl font-bold text-emerald-700">98,4%</div>
              <div className="text-xs font-semibold text-slate-700">Taux de Lettrage Auto</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Banques & Mobile Money</div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="text-2xl font-bold text-slate-900">17 États</div>
              <div className="text-xs font-semibold text-slate-700">Espace Juridique OHADA</div>
              <div className="text-[11px] text-slate-500 mt-0.5">UEMOA • CEMAC • RDC • Guinée</div>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div className="text-2xl font-bold text-slate-900">100%</div>
              <div className="text-xs font-semibold text-slate-700">SYSCOHADA AUDCIF</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Attestation & 36 Notes</div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. APERÇU RÉALISTE DE L'INTERFACE LOGICIELLE (Fini le fond noir)
      ───────────────────────────────────────────────────────────── */}
      <section id="interface-apercu" className="py-16 bg-slate-100/70 border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Ergonomie de Travail Quotidienne
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Un Environnement Clair, Précis et Conçu Pour les Données Financières
            </h2>
          </div>

          {/* FENÊTRE LOGICIELLE INSTITUTIONNELLE (MOCKUP INTERFACE PROPRE) */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-xl overflow-hidden">
            {/* Fenêtre OS Header */}
            <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-slate-300 inline-block" />
                <span className="w-3 h-3 rounded-full bg-slate-300 inline-block" />
                <span className="w-3 h-3 rounded-full bg-slate-300 inline-block" />
                <span className="text-xs font-medium text-slate-600 ml-2 font-mono">
                  {persona === "cabinet"
                    ? "cabinet360.app/production/dossier-ste-africaine-industrie/liasse"
                    : "cabinet360.app/client-portal/dashboard-tresorerie"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Base SYSCOHADA Synchronisée</span>
              </div>
            </div>

            {/* Contenu dynamique de la fenêtre selon Persona */}
            {persona === "cabinet" ? (
              <div className="p-6 space-y-6">
                {/* Barre supérieure du dossier client */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">Dossier : Société Industrielle Sahélienne SA</h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Exercice 2025 • Système Normal
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      NIF : 00482910-B • Registre du Commerce : SN-DKR-2018-B-1492 • Régime : Réel Normal
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-600 font-medium">Contrôle de Clôture :</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200">
                      <Check size={13} />
                      Bilan Équilibré (Actif = Passif)
                    </span>
                  </div>
                </div>

                {/* Grille de contrôle de la liasse */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Total Actif Brut
                    </span>
                    <div className="text-xl font-bold text-slate-900 mt-1 font-mono">1 428 500 000 XOF</div>
                    <div className="text-[11px] text-emerald-700 font-medium mt-1">
                      Amortissements & Dépréciations : 312 400 000 XOF
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Résultat Net de l'Exercice
                    </span>
                    <div className="text-xl font-bold text-emerald-700 mt-1 font-mono">+84 620 000 XOF</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Après Impôt sur Sociétés (IS 30% : 36 265 000 XOF)
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Marge de Mission du Cabinet
                    </span>
                    <div className="text-xl font-bold text-slate-900 mt-1 font-mono">68,4%</div>
                    <div className="text-[11px] text-slate-600 mt-1">
                      Temps passé : 24h / 30h budgétées • 0 dérive
                    </div>
                  </div>
                </div>

                {/* Tableau extrait des écritures récentes */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Journal des Opérations Diverses (Contrôle Cut-Off & Régularisations)</span>
                    <span className="text-[11px] text-slate-500 font-normal">4 écritures révisées automatiquement</span>
                  </div>
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-100/60 text-slate-500 text-[10px] uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2">Date</th>
                        <th className="px-4 py-2">Compte</th>
                        <th className="px-4 py-2">Libellé de l'Écriture</th>
                        <th className="px-4 py-2 text-right">Débit (XOF)</th>
                        <th className="px-4 py-2 text-right">Crédit (XOF)</th>
                        <th className="px-4 py-2 text-center">Extourne N+1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      <tr>
                        <td className="px-4 py-2.5 text-slate-500">31/12/2025</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">605100</td>
                        <td className="px-4 py-2.5">Factures non parvenues (FNP) - Fourniture usine</td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">4 850 000</td>
                        <td className="px-4 py-2.5 text-right">-</td>
                        <td className="px-4 py-2.5 text-center text-emerald-700 font-bold">Automatique</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-slate-500">31/12/2025</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">408100</td>
                        <td className="px-4 py-2.5">Fournisseurs - Factures non parvenues</td>
                        <td className="px-4 py-2.5 text-right">-</td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">4 850 000</td>
                        <td className="px-4 py-2.5 text-center text-emerald-700 font-bold">Automatique</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 text-slate-500">31/12/2025</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">476100</td>
                        <td className="px-4 py-2.5">Charges constatées d'avance (Assurance 1er trim. 2026)</td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">1 200 000</td>
                        <td className="px-4 py-2.5 text-right">-</td>
                        <td className="px-4 py-2.5 text-center text-emerald-700 font-bold">Automatique</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {/* Barre supérieure du portail client PME */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Espace Trésorerie & Ventes • Établissements Traoré & Fils</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Client suivi par : Cabinet d'Expertise Comptable Diop & Associés
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-teal-50 border border-teal-200 rounded text-xs font-semibold text-teal-800">
                    <Smartphone size={13} />
                    <span>Lien WhatsApp Connecté</span>
                  </div>
                </div>

                {/* Résumé trésorerie PME */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Solde Bancaire Disponible
                    </span>
                    <div className="text-xl font-bold text-slate-900 mt-1 font-mono">36 400 000 XOF</div>
                    <div className="text-[11px] text-slate-600 mt-1">Banque Principale (Relevé du jour)</div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Comptes Mobile Money
                    </span>
                    <div className="text-xl font-bold text-teal-700 mt-1 font-mono">12 150 000 XOF</div>
                    <div className="text-[11px] text-slate-600 mt-1">Wave Business + Orange Money Pro</div>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
                      Factures Clients en Attente
                    </span>
                    <div className="text-xl font-bold text-amber-700 mt-1 font-mono">8 920 000 XOF</div>
                    <div className="text-[11px] text-slate-600 mt-1">Relance Mobile Money activée</div>
                  </div>
                </div>

                {/* Flux des justificatifs récents transmis */}
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Derniers reçus photographiés et transmis au cabinet</span>
                    <span className="text-emerald-700 font-medium">Reconnaissance OCR 100% Validée</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">TotalEnergies • Station Dakar Pont</div>
                        <div className="text-[11px] text-slate-500">Ticket Carburant • 45 000 XOF • NIF 001294829</div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Comptabilisé
                      </span>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">Hôtel Ivoire • Déjeuner de Mission</div>
                        <div className="text-[11px] text-slate-500">Note de Frais • 68 000 XOF • Facture normalisée</div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                        Comptabilisé
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. SECTION CLÉ : LA PASSERELLE CABINET ⇄ PME
      ───────────────────────────────────────────────────────────── */}
      <section id="collaboration-pme" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 block mb-2">
              Architecture de Collaboration Quotidienne
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Comment le Cabinet Équipe ses Clients PME Sans Friction
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Le cabinet d'expertise comptable génère une URL spécifique et sécurisée pour son client. Le dirigeant de la PME peut utiliser cette application directement sur son poste de travail ou choisir la délégation par simple envoi de photos.
            </p>
          </div>

          {/* Les 3 Étapes du Fonctionnement */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-300 text-slate-900 flex items-center justify-center font-bold text-sm mb-4 shadow-sm">
                1
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Le Cabinet Génère l'URL Client</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Depuis son panneau d'administration, l'expert paramètre les droits du client : facturation certifiée, consultation de solde, ou simple dépôt de pièces.
              </p>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-300 text-slate-900 flex items-center justify-center font-bold text-sm mb-4 shadow-sm">
                2
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">La PME Installe l'App ou Utilise WhatsApp</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Le client ouvre le lien et ajoute l'application en un clic sur son ordinateur (PWA) ou converse directement avec le bot WhatsApp sécurisé du cabinet.
              </p>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-300 text-slate-900 flex items-center justify-center font-bold text-sm mb-4 shadow-sm">
                3
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">Intégration Directe dans la Comptabilité</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Les factures, encaissements et justificatifs sont directement pré-ventilés dans les comptes du plan SYSCOHADA pour validation par l'équipe du cabinet.
              </p>
            </div>
          </div>

          {/* Sélecteur de Mode : Co-production vs Délégation Totale */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Modalité de collaboration adaptée à la maturité de chaque PME :
                </span>
                <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                  {workflowMode === "coproduction"
                    ? "Option A : Mode Co-Production (La PME gère sa facturation et sa trésorerie)"
                    : "Option B : Mode Délégation Totale (La PME envoie ses pièces par WhatsApp, le cabinet saisit tout)"}
                </h4>
              </div>

              <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                <button
                  type="button"
                  onClick={() => setWorkflowMode("coproduction")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    workflowMode === "coproduction"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Monitor size={13} className="inline mr-1.5" />
                  Option A : Co-Production PWA
                </button>

                <button
                  type="button"
                  onClick={() => setWorkflowMode("delegation")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    workflowMode === "delegation"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <MessageCircle size={13} className="inline mr-1.5" />
                  Option B : Délégation WhatsApp
                </button>
              </div>
            </div>

            {/* Détails du mode sélectionné */}
            {workflowMode === "coproduction" ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-slate-900">
                    Pour les entreprises structurées souhaitant facturer et suivre leurs créances
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Grâce au lien envoyé par le cabinet, le dirigeant et son équipe émettent des factures certifiées avec QR Code fiscal, encaissent par Mobile Money et consultent leur position bancaire sans jamais risquer de dérégler les écritures comptables du cabinet.
                  </p>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-emerald-700" />
                      <span>Émission de factures électroniques conformes aux normes DGI locales</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-emerald-700" />
                      <span>Passerelle Mobile Money (Wave, Orange Money) pour relances instantanées</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-emerald-700" />
                      <span>Alimentation instantanée des journaux de ventes et de trésorerie du cabinet</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 text-xs">
                  <div className="flex justify-between items-center text-slate-500 pb-2 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">SYNCHRONISATION CLIENT ➔ CABINET</span>
                    <span className="text-emerald-700 font-bold">Flux Direct Sécurisé</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-900">Facture Client Vente FAC-2025-104</div>
                      <div className="text-[11px] text-slate-500">Sté Générale de Commerce • QR Code e-MECeF Validé</div>
                    </div>
                    <span className="font-bold font-mono text-slate-900">8 450 000 XOF</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-900">Règlement Reçu Wave Business</div>
                      <div className="text-[11px] text-slate-500">Lettrage automatique sur facture FAC-2025-098</div>
                    </div>
                    <span className="font-bold font-mono text-emerald-700">+3 200 000 XOF</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="space-y-4">
                  <h3 className="text-xl font-bold text-slate-900">
                    Pour les dirigeants de terrain et commerçants : zéro saisie manuelle
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Le client n'a besoin d'aucune formation : il photographie chaque ticket de caisse, reçu de carburant ou quittance et l'envoie sur le numéro WhatsApp officiel du cabinet. Le moteur OCR extrait les montants et le NIF pour pré-générer l'écriture.
                  </p>
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-teal-700" />
                      <span>Extraction automatique de la date, du montant TTC, de la TVA et du NIF fournisseur</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-teal-700" />
                      <span>Proposition automatique du compte de charge SYSCOHADA (classe 6)</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 size={15} className="text-teal-700" />
                      <span>Validation groupée par le collaborateur comptable en un clic</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3 text-xs">
                  <div className="flex justify-between items-center text-slate-500 pb-2 border-b border-slate-100">
                    <span className="font-semibold text-slate-700">WHATSAPP REÇU DU CLIENT</span>
                    <span className="text-teal-700 font-bold">Pièce Reçue il y a 3 min</span>
                  </div>
                  <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-1.5">
                    <div className="font-bold text-emerald-900">📷 Pièce Justificative : Recu_Fournitures_Papeterie.jpg</div>
                    <div className="text-[11px] text-slate-600">
                      Montant : 125 000 XOF • Fournisseur : Librairie Papeterie Centrale • NIF : 00294184
                    </div>
                    <div className="text-[11px] text-emerald-800 font-mono font-bold pt-0.5">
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
          5. LES 7 PÔLES D'EXCELLENCE DU CABINET D'EXPERTISE COMPTABLE
      ───────────────────────────────────────────────────────────── */}
      <section id="poles-expertise" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 block mb-2">
              Couverture Métier Complète
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              L'Ensemble des Missions du Cabinet Réunies sur une Plateforme Unique
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Cabinet 360 n'est pas un simple outil de saisie : il structure l'intégralité des lignes de service d'un cabinet moderne dans la zone OHADA.
            </p>
          </div>

          {/* Grille des 7 Pôles en cartes blanches élégantes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {polesMetierCabinet.map((pole) => {
              const Icon = pole.icon;
              return (
                <div
                  key={pole.id}
                  className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className={`w-11 h-11 rounded-lg flex items-center justify-center border ${pole.accentColor}`}>
                        <Icon size={22} />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded bg-slate-100 text-slate-600 border border-slate-200">
                        {pole.badge}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {pole.titre}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">
                      {pole.description}
                    </p>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {pole.pointsForts.map((pt, i) => (
                        <div key={i} className="flex items-start gap-2 text-[11px] text-slate-700">
                          <CheckCircle2 size={13} className="text-emerald-700 flex-shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6">
                    <Link
                      href={pole.link}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800 transition"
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
          6. SHOWCASE INTERACTIF PAR ONGLETS (Détail Rigoureux)
      ───────────────────────────────────────────────────────────── */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
              Détail Opérationnel par Mission
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Explorez le Fonctionnement Spécifique de Chaque Pôle
            </h2>
          </div>

          {/* Onglets de sélection sobres */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {polesMetierCabinet.map((pole, idx) => (
              <button
                key={pole.id}
                onClick={() => setActivePoleTab(idx)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activePoleTab === idx
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {pole.nomCourt}
              </button>
            ))}
          </div>

          {/* Carte de contenu détaillée */}
          {(() => {
            const current = polesMetierCabinet[activePoleTab];
            return (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 space-y-4">
                  <div className="inline-block bg-white text-slate-700 text-xs font-bold px-3 py-1 rounded border border-slate-200">
                    Norme : {current.badge}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900">{current.titre}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{current.description}</p>
                  <div className="space-y-2 pt-2">
                    {current.pointsForts.map((pt, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-slate-700">
                        <CheckCircle2 size={15} className="text-emerald-700 flex-shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2">
                    <Link
                      href={current.link}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition"
                    >
                      <span>Ouvrir l'écran correspondant</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b border-slate-100">
                    <span className="font-semibold text-slate-800">MODULE CONTRÔLÉ : {current.nomCourt.toUpperCase()}</span>
                    <span className="text-[11px] font-medium text-emerald-700">100% Conforme SYSCOHADA</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-slate-900 flex justify-between">
                      <span>Niveau de Couverture Réglementaire</span>
                      <span className="text-emerald-700">Validé</span>
                    </div>
                    <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-600 w-full" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-[10px] text-slate-500 block uppercase">Piste d'Audit Fiable</span>
                      <span className="font-bold text-slate-900">Horodatage & Traçabilité</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                      <span className="text-[10px] text-slate-500 block uppercase">Format de Restitution</span>
                      <span className="font-bold text-emerald-800">Plaquette & Liasses DGI</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          7. SIMULATEUR DE RENTABILITÉ CABINET
      ───────────────────────────────────────────────────────────── */}
      <section id="roi" className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 md:p-10 shadow-sm">
            <div className="text-center max-w-xl mx-auto mb-8">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 block mb-1">
                Calculateur de Temps & Rentabilité Cabinet
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Estimation du Gain Opérationnel Mensuel
              </h2>
            </div>

            {/* Curseur de dossiers */}
            <div className="max-w-md mx-auto mb-8 space-y-3">
              <div className="flex justify-between text-xs font-semibold text-slate-700">
                <span>Portefeuille de dossiers suivis :</span>
                <span className="font-bold text-slate-900 font-mono text-sm">{dossiersCount} dossiers</span>
              </div>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={dossiersCount}
                onChange={(e) => setDossiersCount(Number(e.target.value))}
                className="w-full accent-emerald-700 bg-slate-200 h-2 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono">
                <span>10 dossiers</span>
                <span>75 dossiers</span>
                <span>150 dossiers</span>
              </div>
            </div>

            {/* Résultats chiffrés */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto text-center">
              <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Temps Économisé par Mois</div>
                <div className="text-3xl font-bold text-slate-900 font-mono">{heuresGagneesMois} heures</div>
                <div className="text-[11px] text-slate-500 mt-1">Gains sur saisie, cut-off et lettrage</div>
              </div>

              <div className="p-5 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500 uppercase font-semibold mb-1">Valorisation Annuelle Estimée</div>
                <div className="text-3xl font-bold text-emerald-800 font-mono">{economieAnnuelleXOF} XOF</div>
                <div className="text-[11px] text-slate-500 mt-1">Basée sur un taux horaire moyen de 8 500 F</div>
              </div>
            </div>

            <div className="text-center mt-8">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition"
              >
                <span>Accéder à mon espace cabinet</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          8. LES 17 ÉTATS DU TRAITÉ OHADA
      ───────────────────────────────────────────────────────────── */}
      <section id="ohada" className="py-14 bg-white border-b border-slate-200 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
            Périmètre d'Application Régionale
          </span>
          <h3 className="text-base font-bold text-slate-800 mb-6">
            Déployé et Opérationnel à Travers les 17 États Membres de l'OHADA
          </h3>

          <div className="flex flex-wrap justify-center gap-2.5 max-w-4xl mx-auto">
            {paysOhada.map((p, i) => (
              <div
                key={i}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
              >
                <span>{p.drapeau}</span>
                <span>{p.nom}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          9. BANNIÈRE D'ACCÈS SOBRE
      ───────────────────────────────────────────────────────────── */}
      <section className="py-16 bg-slate-50 text-center">
        <div className="max-w-3xl mx-auto px-4 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Accédez à la Plateforme Cabinet 360
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            Identifiez-vous pour accéder à la gestion de vos dossiers comptables, à vos liasses fiscales et au pilotage de vos clients PME.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 shadow-sm transition"
            >
              <Lock size={14} className="text-emerald-400" />
              <span>Se Connecter au Cabinet 360</span>
              <ArrowRight size={14} />
            </Link>

            <Link
              href="/plan"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition"
            >
              <span>Consulter l'Index des 328 Écrans</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          10. FOOTER INSTITUTIONNEL PROPRE
      ───────────────────────────────────────────────────────────── */}
      <footer className="py-10 bg-white border-t border-slate-200 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center font-bold text-sm">
              C
            </div>
            <div>
              <span className="font-bold text-slate-800">CABINET 360</span>
              <span className="text-[10px] text-slate-500 block">Plateforme Financière & Comptable Zone OHADA</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[11px] text-slate-600">
            <Link href="/login" className="hover:text-slate-900 transition-colors">Connexion</Link>
            <Link href="/cockpit" className="hover:text-slate-900 transition-colors">Espace Client PME</Link>
            <Link href="/plan" className="hover:text-slate-900 transition-colors">Plan des 328 Écrans</Link>
            <Link href="/documentation" className="hover:text-slate-900 transition-colors">Documentation Normative</Link>
          </div>

          <div className="text-[11px] text-slate-500">
            © {new Date().getFullYear()} Cabinet 360 • Conforme AUDCIF, ISA, AUSCGIE & Directives Régionales
          </div>
        </div>
      </footer>
    </div>
  );
}
