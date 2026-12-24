import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowRight, BarChart3, BookOpen, BriefcaseBusiness, Building2, Calculator, ChevronRight, CircleDollarSign, ClipboardCheck, FileBarChart, FileText, Landmark, Layers3, Menu, ShieldCheck, Wallet } from "lucide-react";
import { publicCatalogue } from "@/lib/public-catalogue";
import { CabinetHeroVideo } from "@/components/public/CabinetHeroVideo";
import { OffersSection } from "@/components/public/OffersSection";
import { SectionOng } from "@/components/home/SectionOng";
import { SectionSecteurPublic } from "@/components/home/SectionSecteurPublic";
import { SectionFormes } from "@/components/home/SectionFormes";
import { Nouveautes } from "@/components/home/Nouveautes";

const moduleIcons = [BarChart3, BriefcaseBusiness, ClipboardCheck, Layers3, Calculator, ClipboardCheck, FileText, ShieldCheck, Building2, FileBarChart, Wallet, CircleDollarSign];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f6f7f5] text-[#192c25]">
      <header className="sticky top-0 z-30 border-b border-[#dce4de] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-8">
          <Link href="/" className="hidden items-center gap-3 sm:flex" aria-label="Cabinet 360, accueil">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#006b42] text-white"><Landmark size={23} /></span>
            <span className="text-xl font-extrabold tracking-tight">Cabinet<span className="text-[#006b42]">360</span></span>
          </Link>
          <Link href="/decouvrir" className="inline-flex items-center gap-2 rounded-xl bg-[#006b42] px-3 py-2.5 text-sm font-extrabold text-white shadow-sm sm:py-3 hover:bg-[#005535] sm:px-6 sm:text-lg">
            <BookOpen size={21} className="shrink-0" /> Voir le catalogue complet
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-[#40544a] lg:flex" aria-label="Navigation publique">
            <Link href="/decouvrir" className="hover:text-[#006b42]">Découvrir les métiers</Link>
            <a href="#clients" className="hover:text-[#006b42]">Tous vos clients</a>
            <a href="#ecosysteme" className="hover:text-[#006b42]">Écosystème</a>
            <Link href="/abonnement" className="hover:text-[#006b42]">Abonnement</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="rounded-xl border border-[#cdd8d0] px-3 py-2.5 text-sm font-bold text-[#006b42] hover:bg-[#e8f3eb]"><span className="hidden sm:inline">Accéder au cabinet</span><span className="sm:hidden">Connexion</span></Link>
            <details className="relative lg:hidden">
              <summary className="cursor-pointer list-none rounded-lg border border-[#dce4de] p-2" aria-label="Menu"><Menu size={20} /></summary>
              <nav className="absolute right-0 z-10 mt-2 grid w-44 gap-3 rounded-xl border border-[#dce4de] bg-white p-4 text-sm shadow-lg">
                <Link href="/decouvrir">Découvrir les métiers</Link><a href="#ecosysteme">Écosystème</a><Link href="/abonnement">Abonnement</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-[#10281e] text-white" aria-label="Présentation de Cabinet 360">
        <CabinetHeroVideo />
        <div className="hero-cabinet-overlay absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto flex min-h-[570px] max-w-7xl flex-col justify-center px-5 pb-16 pt-[280px] sm:min-h-[600px] sm:pt-24 sm:px-8 lg:min-h-[620px] lg:py-20">
          <div className="max-w-2xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#163c2d]/80 px-4 py-2 text-xs font-bold tracking-wide text-[#e4f8e9]">
              <span className="h-2 w-2 rounded-full bg-[#ffc56b]" /> Espace des professionnels du chiffre
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Le cabinet d’expertise, réuni dans un seul espace.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/90 sm:text-lg">
              Pilotez vos dossiers, la production comptable et les missions de conseil dans un environnement adapté aux métiers de l’espace OHADA.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/login" className="inline-flex items-center gap-2 rounded-xl bg-[#a8e5b8] px-5 py-3.5 font-bold text-[#123321] shadow-lg hover:bg-[#c3f2ce]">Ouvrir mon espace <ArrowRight size={18} /></Link>
              <Link href="/decouvrir" className="inline-flex items-center gap-2 rounded-xl border border-white/55 bg-[#183a2b]/80 px-5 py-3.5 font-bold text-white hover:bg-[#24543c]">Explorer les métiers <ChevronRight size={18} /></Link>
            </div>
          </div>
        </div>
      </section>
      <section id="metiers" className="border-y border-[#dce4de] bg-[#f9f5ec]">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:py-16">
          <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">Les métiers</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Douze modules, un seul espace de travail</h2>
          <p className="mt-2 text-[#506359]">Découvrez les métiers et les outils du cabinet dans le catalogue complet.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {publicCatalogue.map(({ title, description: detail }, index) => {
              const Icon = moduleIcons[index] ?? Layers3;
              return <Link key={title} href={"/decouvrir#module-" + (index + 1)} style={{ "--module-index": index } as CSSProperties} className="public-module-card group flex items-start gap-3 rounded-2xl border border-[#dce4de] bg-white p-4 shadow-sm hover:border-[#006b42] hover:shadow-md">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e8f3eb] text-[#006b42]"><Icon size={20} /></span>
              <span className="min-w-0"><span className="block font-bold">{title}</span><span className="mt-1 block text-sm leading-5 text-[#506359]">{detail}</span></span>
              <ArrowRight size={15} className="ml-auto shrink-0 text-[#006b42] opacity-0 group-hover:opacity-100" />
            </Link>})}
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/abonnement" className="inline-flex items-center gap-2 rounded-xl border border-[#cdd8d0] px-5 py-3 font-bold">Demander un abonnement <ArrowRight size={17} /></Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8" aria-label="Catalogue complet">
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#006b42] p-6 text-white sm:p-8">
          <div><h2 className="text-2xl font-extrabold sm:text-3xl">Explorez les douze modules</h2><p className="mt-2 text-white/90">Retrouvez toutes les fonctionnalités et les outils métier.</p></div>
          <Link href="/decouvrir" className="inline-flex items-center gap-3 rounded-xl border-2 border-white bg-[#005535] px-5 py-3 text-lg font-extrabold text-white hover:bg-[#00462b]">
            <BookOpen size={21} /> Voir le catalogue complet <ArrowRight size={19} />
          </Link>
        </div>
      </section>

      <Nouveautes />
      <section id="clients" className="scroll-mt-20 border-t border-[#dce4de] bg-white px-5 pb-2 pt-12 sm:px-8" aria-labelledby="clients-titre">
        <div className="mx-auto max-w-6xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006b42]">Tous les clients d&apos;un cabinet</p>
          <h2 id="clients-titre" className="mt-1.5 text-2xl font-bold tracking-tight text-[#18181B] sm:text-3xl">Chaque client tenu selon ses propres règles</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-600 sm:text-base">Un portefeuille réel mêle sociétés commerciales, associations et ONG, établissements et entreprises publics, GIE, coopératives et petits entrepreneurs. Cabinet 360 applique à chacun son référentiel, son régime fiscal et ses obligations.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm">
            <a href="#ong" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006b42] hover:text-[#006b42]">Associations et ONG (SYCEBNL)</a>
            <a href="#secteur-public" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006b42] hover:text-[#006b42]">Secteur public et entreprises publiques</a>
            <a href="#formes" className="rounded-full border border-stone-300 px-4 py-1.5 font-medium text-[#18181B] hover:border-[#006b42] hover:text-[#006b42]">GIE, coopératives, entreprenants</a>
          </div>
        </div>
      </section>
      <SectionOng />
      <SectionSecteurPublic />
      <SectionFormes />
      <OffersSection />
      <footer id="ecosysteme" className="mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-5 py-8 text-sm text-[#506359] sm:px-8">
        <span className="mr-auto font-bold text-[#192c25]">Cabinet 360 · Écosystème</span>
        <Link href="/decouvrir#module-5">Secteurs et formes juridiques</Link><Link href="/decouvrir">Catalogue des outils</Link><Link href="/abonnement" className="inline-flex items-center gap-1"><BookOpen size={15} /> Abonnement</Link>
        <span className="flex w-full flex-wrap gap-4 border-t border-[#dce4de] pt-4 text-xs"><Link href="/conditions">Conditions d&apos;utilisation</Link><Link href="/mentions-legales">Mentions légales</Link><Link href="/confidentialite">Confidentialité</Link><Link href="/securite">Sécurité</Link><Link href="/login">Se connecter</Link></span>
      </footer>
    </main>
  );
}
