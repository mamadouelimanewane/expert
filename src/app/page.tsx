"use client";

import { SectionOng } from "@/components/home/SectionOng";
import { SectionSecteurPublic } from "@/components/home/SectionSecteurPublic";
import { SectionFormes } from "@/components/home/SectionFormes";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { TOUS_LES_ECRANS } from "@/lib/navigation/routes";
import { Nouveautes } from "@/components/home/Nouveautes";
import { ModulesShowcase } from "@/components/home/ModulesShowcase";
import { ApercuOutils } from "@/components/home/ApercuOutils";
import { OffersSection } from "@/components/public/OffersSection";

interface PreviewTab {
  id: string;
  label: string;
  leftCard: {
    eyebrow: string;
    title: string;
    detail: string;
    href: string;
  };
  centerCard: {
    eyebrow: string;
    title: string;
    detail: string;
    href: string;
  };
  kpiCard: {
    eyebrow: string;
    value: string;
    caption: string;
  };
}

const PREVIEW_TABS: PreviewTab[] = [
  {
    id: "imputation",
    label: "1. Auto-Imputation IA",
    leftCard: {
      eyebrow: "Relevé CBAO / MT940",
      title: "PRLV SENELEC DAKAR",
      detail: "Compte 605100 • Confiance 98%",
      href: "/banque/rapprochement-zero-touch",
    },
    centerCard: {
      eyebrow: "Mobile Money • Journal 582",
      title: "Encaissement Wave B2B",
      detail: "+2 750 000 F CFA (Lettré 411)",
      href: "/cockpit",
    },
    kpiCard: {
      eyebrow: "Productivité Cabinet",
      value: "122 heures / mois",
      caption: "Économisées sur 35 dossiers suivis",
    },
  },
  {
    id: "facture-wave",
    label: "2. Facture QR & Wave",
    leftCard: {
      eyebrow: "e-Facture Certifiée DGI",
      title: "FNE Côte d'Ivoire / e-Tax",
      detail: "QR Code & Hash SHA-256 scellés",
      href: "/fiscalite/facturation-electronique",
    },
    centerCard: {
      eyebrow: "Règlement Mobile Money",
      title: "Lien Wave & Orange Money",
      detail: "Réconciliation 582 / 411 immédiate",
      href: "/banque/rapprochement-zero-touch",
    },
    kpiCard: {
      eyebrow: "Trésorerie Clients",
      value: "-42 % DSO moyen",
      caption: "Relances automatisées & lettrage direct",
    },
  },
  {
    id: "audit-liasse",
    label: "3. Audit & Liasse EDI",
    leftCard: {
      eyebrow: "Liasse Fiscale XML EDI",
      title: "Bilan, CdR & TFT SYSCOHADA",
      detail: "Contrôle bloquant • 0 anomalie",
      href: "/reporting/plaquette-annuelle",
    },
    centerCard: {
      eyebrow: "Audit Forensique ISA 240",
      title: "Loi de Benford & Jet Testing",
      detail: "Circularisation ISA 505 automatisée",
      href: "/audit/forensique-jet",
    },
    kpiCard: {
      eyebrow: "Avancement Clôture",
      value: "20 / 23 cycles",
      caption: "Visa Associé Signataire prêt",
    },
  },
];

const CORE_PILLARS = [
  {
    title: "Production & Liasses",
    description:
      "Bilan, CdR, TFT, clôture collaborative et export XML EDI DGI.",
    href: "/reporting/plaquette-annuelle",
  },
  {
    title: "Banque & Mobile Money",
    description:
      "Import MT940, QR Wave/OM et paiements salaires en masse.",
    href: "/banque/rapprochement-zero-touch",
  },
  {
    title: "Audit CAC & Juridique",
    description:
      "Loi de Benford ISA 240, circularisation et actes AUSCGIE.",
    href: "/audit/forensique-jet",
  },
  {
    title: "Passerelle Client PME",
    description:
      "Portail marque blanche et collecte de reçus WhatsApp OCR.",
    href: "/cockpit",
  },
];

const OHADA_STATES = [
  "Sénégal",
  "Côte d'Ivoire",
  "Cameroun",
  "Bénin",
  "Burkina Faso",
  "Mali",
  "Togo",
  "Niger",
  "Gabon",
  "Congo",
  "RD Congo",
  "Guinée",
  "Tchad",
  "Centrafrique",
  "Guinée-Bissau",
  "Guinée Équatoriale",
  "Comores",
];

export default function HomePage() {
  const router = useRouter();
  const totalEcrans = TOUS_LES_ECRANS.length;
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [email, setEmail] = useState<string>("");

  const activeTab = PREVIEW_TABS[activeTabIndex];

  const handleQuickStart = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (cleaned) {
      router.push(`/login?email=${encodeURIComponent(cleaned)}`);
    } else {
      router.push("/login");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#18181B] antialiased flex flex-col">
      {/* Barre unique sobre (Option 1B — Graphite, Papier Chaud & Vert Patrimonial) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#006B3F] text-white flex items-center justify-center font-bold text-sm tracking-tight">
              C
            </div>
            <span className="font-bold text-base tracking-tight text-[#18181B]">
              CABINET<span className="text-[#B45309]">360</span>
            </span>
            <span className="hidden sm:inline-block text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
              OHADA • 17 États
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <a href="#produit" className="hover:text-[#18181B] transition-colors">
              Produit
            </a>
            <a href="#modules" className="hover:text-[#18181B] transition-colors">
              Modules
            </a>
            <Link href="/outils" className="hover:text-[#18181B] transition-colors">
              Les outils
            </Link>
            <a href="#clients" className="hover:text-[#18181B] transition-colors">
              Tous vos clients
            </a>
            <a href="#nouveautes" className="hover:text-[#18181B] transition-colors">
              Nouveautés
            </a>
            <a href="#piliers" className="hover:text-[#18181B] transition-colors">
              Pour Cabinets &amp; PME
            </a>
            <a href="#conformite" className="hover:text-[#18181B] transition-colors">
              Conformité DGI
            </a>
            <Link href="/tarifs" className="hover:text-[#18181B] transition-colors">
              Tarifs
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/plan"
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-[#18181B] bg-stone-100 hover:bg-stone-200 border border-stone-200 transition-colors"
            >
              <LayoutGrid className="w-4 h-4 text-[#006B3F]" />
              <span>Tout Voir ({totalEcrans} écrans)</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#18181B] hover:bg-stone-800 text-white transition-colors"
            >
              <span>Connexion</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero centré style éditorial */}
        <section className="px-5 sm:px-8 pt-12 pb-10 bg-gradient-to-b from-white to-[#FAF9F7] text-center">
          <div className="max-w-3xl mx-auto space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">
              Suite Comptable &amp; Financière • SYSCOHADA Révisé • ISA &amp; ONECCA
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#18181B] leading-[1.08]">
              La comptabilité OHADA et la trésorerie, enfin automatisées.
            </h1>
            <p className="text-base text-stone-600 max-w-xl mx-auto leading-relaxed">
              Tenue automatisée, liasses SYSCOHADA, commissariat aux comptes, réponse aux appels d&apos;offres et encaissements Wave / Orange Money dans un espace unifié pour le cabinet et tous ses clients : sociétés, GIE, coopératives, entreprenants, associations et ONG, entités publiques.
            </p>

            <form
              onSubmit={handleQuickStart}
              className="max-w-lg mx-auto pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-1.5 rounded-xl border border-stone-300 shadow-sm"
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="expert@votre-cabinet.com"
                aria-label="Adresse email professionnelle"
                className="flex-1 px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-stone-400 bg-transparent outline-none"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Tester maintenant</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="text-sm text-stone-500 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2">
              <span>Accès libre en mode test</span>
              <span className="text-stone-300" aria-hidden="true">
                •
              </span>
              <Link
                href="/plan"
                className="font-semibold text-[#18181B] hover:text-[#006B3F] underline underline-offset-4 transition-colors"
              >
                Tout Voir — {totalEcrans} écrans disponibles →
              </Link>
              <span className="text-stone-300" aria-hidden="true">
                •
              </span>
              <Link
                href="/cockpit"
                className="font-medium text-stone-600 hover:text-[#18181B] transition-colors"
              >
                Passerelle PME
              </Link>
            </div>
          </div>

          {/* Aperçu produit unique à 3 onglets */}
          <div
            id="produit"
            className="max-w-5xl mx-auto mt-10 bg-white rounded-xl border border-stone-200 shadow-sm p-5 sm:p-6 text-left scroll-mt-20"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-200">
              <div className="flex flex-wrap gap-1.5 bg-stone-100 p-1 rounded-lg">
                {PREVIEW_TABS.map((tab, idx) => {
                  const isActive = idx === activeTabIndex;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTabIndex(idx)}
                      className={`px-3.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                        isActive
                          ? "font-semibold bg-white text-[#18181B] shadow-xs border border-stone-200"
                          : "font-medium text-stone-600 hover:text-[#18181B]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-medium text-stone-500">
                Synchronisation temps réel • MongoDB Atlas
              </span>
            </div>

            <div className="pt-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <Link
                href={activeTab.leftCard.href}
                className="block bg-[#FAF9F7] hover:bg-stone-100/80 p-4 rounded-lg border border-stone-200 transition-colors"
              >
                <span className="text-stone-500 font-medium">
                  {activeTab.leftCard.eyebrow}
                </span>
                <div className="font-semibold text-[#18181B] mt-1 text-sm">
                  {activeTab.leftCard.title}
                </div>
                <div className="text-[#006B3F] font-mono font-semibold mt-2">
                  {activeTab.leftCard.detail}
                </div>
              </Link>

              <Link
                href={activeTab.centerCard.href}
                className="block bg-[#FAF9F7] hover:bg-stone-100/80 p-4 rounded-lg border border-stone-200 transition-colors"
              >
                <span className="text-stone-500 font-medium">
                  {activeTab.centerCard.eyebrow}
                </span>
                <div className="font-semibold text-[#18181B] mt-1 text-sm">
                  {activeTab.centerCard.title}
                </div>
                <div className="text-[#18181B] font-mono font-semibold mt-2">
                  {activeTab.centerCard.detail}
                </div>
              </Link>

              <div className="bg-[#18181B] text-white p-4 rounded-lg border border-[#18181B]">
                <span className="text-stone-300 font-medium">
                  {activeTab.kpiCard.eyebrow}
                </span>
                <div className="text-2xl font-bold text-[#F59E0B] mt-1 tabular-nums">
                  {activeTab.kpiCard.value}
                </div>
                <div className="text-xs text-stone-300 mt-1">
                  {activeTab.kpiCard.caption}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 piliers sobres */}
        <section
          id="piliers"
          className="px-5 sm:px-8 py-8 bg-[#FAF9F7] border-t border-stone-200 scroll-mt-20"
        >
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {CORE_PILLARS.map((pillar) => (
              <Link
                key={pillar.title}
                href={pillar.href}
                className="group bg-white hover:border-stone-300 p-4 rounded-lg border border-stone-200 transition-colors"
              >
                <strong className="text-[#18181B] group-hover:text-[#006B3F] text-sm font-semibold flex items-center justify-between mb-1 transition-colors">
                  <span>{pillar.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-[#006B3F]" />
                </strong>
                <span className="text-stone-600 leading-relaxed block">
                  {pillar.description}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Boîtes de présentation des 12 grands modules */}
        <ModulesShowcase />

        {/* Tous les outils, module par module */}
        <ApercuOutils />

        {/* Derniers modules ajoutés */}
        <Nouveautes />

        {/* Associations, ONG et projets de développement (SYCEBNL) */}
        <section id="clients" className="px-5 sm:px-8 pt-12 pb-2 bg-white border-t border-stone-200 scroll-mt-20" aria-labelledby="clients-titre">
          <div className="max-w-6xl mx-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">Tous les clients d&apos;un cabinet</p>
            <h2 id="clients-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">Chaque client tenu selon ses propres règles</h2>
            <p className="mt-3 max-w-3xl text-sm sm:text-base text-stone-600 leading-relaxed">Un portefeuille réel mêle sociétés commerciales, associations et ONG, établissements et entreprises publics, GIE, coopératives et petits entrepreneurs. Cabinet 360 applique à chacun son référentiel, son régime fiscal et ses obligations.</p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <a href="#ong" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006B3F] hover:text-[#006B3F]">Associations et ONG (SYCEBNL)</a>
              <a href="#secteur-public" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006B3F] hover:text-[#006B3F]">Secteur public et entreprises publiques</a>
              <a href="#formes" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006B3F] hover:text-[#006B3F]">GIE, coopératives, entreprenants</a>
            </div>
          </div>
        </section>
        <SectionOng />
        <SectionSecteurPublic />
        <SectionFormes />

        {/* Reprise des dossiers tenus sur un autre logiciel */}
        <section className="px-5 sm:px-8 py-10 bg-[#FAF9F7] border-t border-stone-200">
          <div className="max-w-5xl mx-auto rounded-xl border border-stone-200 bg-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">
                Changer de logiciel sans ressaisie
              </p>
              <h2 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
                Vos dossiers azô, Sage, Odoo ou Excel repris en quelques minutes
              </h2>
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                Déposez l&apos;export des écritures (grand livre, journaux ou FEC) : Cabinet 360 reconnaît le format, reconstitue la balance de clôture, signale chaque ligne illisible et chaque pièce déséquilibrée, puis l&apos;intègre au dossier.
              </p>
            </div>
            <Link
              href="/comptabilite/migration"
              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#006B3F] hover:bg-[#005733] text-[#FFFFFF] transition-colors"
            >
              <span>Migrer un dossier</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Bandeau sobriété conformité & couverture 17 États OHADA */}
        <section
          id="conformite"
          className="px-5 sm:px-8 py-10 bg-white border-t border-stone-200 scroll-mt-20"
        >
          <div className="max-w-5xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#006B3F]">
                Couverture Réglementaire • Espace OHADA
              </p>
              <h2 className="text-lg font-bold text-[#18181B]">
                Déployé pour les cabinets des 17 États membres
              </h2>
              <p className="text-xs text-stone-600 leading-relaxed">
                Référentiels SYSCOHADA révisé et SYCEBNL (associations et ONG), Actes uniformes sur les sociétés commerciales et le GIE et sur les sociétés coopératives, comptabilité publique UEMOA et loi sénégalaise sur le secteur parapublic, normes d&apos;audit ISA / ISRE 2400 et facture électronique UEMOA &amp; CEMAC.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 lg:max-w-md lg:justify-end">
              {OHADA_STATES.map((state) => (
                <span
                  key={state}
                  className="text-[11px] font-medium px-2.5 py-1 rounded bg-[#FAF9F7] text-stone-700 border border-stone-200"
                >
                  {state}
                </span>
              ))}
            </div>
          </div>
        </section>
        <OffersSection />
      </main>

      {/* Footer sobre */}
      <footer className="bg-[#18181B] text-stone-300 border-t border-stone-800 py-8 px-5 sm:px-8 text-xs">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md bg-[#006B3F] text-white flex items-center justify-center font-bold text-xs">
              C
            </div>
            <div>
              <span className="font-semibold text-white">CABINET 360</span>
              <span className="text-stone-400 block text-[11px]">
                © {new Date().getFullYear()} • Suite Comptable &amp; Financière OHADA
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
            <Link href="/login" className="hover:text-white transition-colors">
              Connexion
            </Link>
            <Link href="/plan" className="text-[#F59E0B] hover:text-amber-300 font-semibold transition-colors">
              Tout Voir ({totalEcrans} écrans)
            </Link>
            <Link href="/cockpit" className="hover:text-white transition-colors">
              Espace PME
            </Link>
            <Link href="/outils" className="hover:text-white transition-colors">
              Tous les outils
            </Link>
            <Link href="/tarifs" className="hover:text-white transition-colors">
              Tarifs
            </Link>
            <Link href="/partenaires" className="hover:text-white transition-colors">
              Cabinets partenaires
            </Link>
            <Link href="/documentation" className="hover:text-white transition-colors">
              Documentation
            </Link>
            <Link href="/securite" className="hover:text-white transition-colors">
              Sécurité
            </Link>
            <Link href="/conditions" className="hover:text-white transition-colors">
              Conditions
            </Link>
            <Link href="/confidentialite" className="hover:text-white transition-colors">
              Confidentialité
            </Link>
            <Link href="/mentions-legales" className="hover:text-white transition-colors">
              Mentions légales
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
