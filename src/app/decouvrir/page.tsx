import Link from "next/link";
import { ArrowLeft, ArrowRight, Landmark, Sparkles } from "lucide-react";
import { publicCatalogue } from "@/lib/public-catalogue";
import { hasCatalogueTrial } from "@/lib/catalogue-trial";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { CatalogueCards } from "@/components/public/CatalogueCards";
import { ToolboxCatalogue } from "@/components/public/ToolboxCatalogue";
import { CatalogueTrialBanner } from "@/components/public/CatalogueTrialBanner";

export const metadata = { title: "Découvrir les métiers | Cabinet 360" };

const colors = ["#176b87", "#08754d", "#ad5b1b", "#7047a3", "#08754d", "#285ea5", "#ad5b1b", "#7047a3", "#176b87", "#285ea5", "#a14b5d", "#08754d"];

export default async function DiscoverPage() {
  const hasAccess = await hasCatalogueTrial() || Boolean((await getServerSession(authOptions))?.user);
  return (
    <main className="min-h-screen bg-[#f8f7f3] text-[#192c25]">
      <header className="border-b border-[#dce4de] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 font-extrabold">
            <span className="rounded-xl bg-[#006b42] p-2.5 text-white"><Landmark size={20} /></span> Cabinet 360
          </Link>
          <div className="flex flex-wrap gap-2 text-sm font-bold">
            <Link href="/login" className="rounded-xl border border-[#cdd8d0] px-4 py-2.5">Connexion</Link>
            <Link href="/abonnement" className="rounded-xl bg-[#006b42] px-4 py-2.5 text-white">Abonnement</Link>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:py-12">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#006b42]"><ArrowLeft size={16} /> Accueil</Link>
        <section className="relative mt-5 overflow-hidden rounded-[2rem] border border-[#cbded1] bg-gradient-to-br from-[#e1f2e6] via-[#f5f7e9] to-[#fce8c9] px-6 py-9 sm:px-10 lg:py-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[28px] border-[#d0e8d8]/70" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-4 right-24 hidden h-20 w-20 rotate-12 rounded-3xl bg-[#f4c879]/55 lg:block" />
          <div className="relative max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-widest text-[#006b42]"><Sparkles size={15} /> Catalogue métier</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Douze modules, <span className="text-[#006b42]">un seul espace de travail</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#40584a]">Découvrez les outils de Cabinet 360 par métier. Cette page présente les douze modules.</p>
            <div className="mt-5">
              <Link href={hasAccess ? "/mes-espaces" : "/abonnement"} className="inline-flex items-center gap-2 rounded-xl bg-[#006b42] px-5 py-3 font-bold text-white">
                {hasAccess ? "Accéder à mes espaces" : "Découvrir les abonnements"} <ArrowRight size={17} />
              </Link>
              <a href="#boite-a-outils" className="ml-3 inline-flex items-center gap-2 rounded-xl border border-[#006b42] bg-white px-5 py-3 font-bold text-[#006b42]">La boîte à outils <ArrowRight size={17} /></a>
            </div>
          </div>
        </section>
        <CatalogueTrialBanner active={hasAccess} position="top" />
        <nav aria-label="Accès aux modules" className="mt-6 flex flex-wrap gap-2.5">
          {publicCatalogue.map((module, index) => (
              <a key={module.title} href={"#module-" + (index + 1)}
              className="rounded-xl border border-black/10 px-4 py-2.5 text-sm font-bold shadow-sm transition hover:brightness-110 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172820]"
                style={{ backgroundColor: colors[index], color: "#ffffff" }}>
              <span style={{ color: "#ffffff" }}>{module.title}</span>
            </a>
          ))}
        </nav>
        <CatalogueCards />
        <ToolboxCatalogue />
        <CatalogueTrialBanner active={hasAccess} position="bottom" />
        <section className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#006b42] p-6 text-white">
          <div><h2 className="text-xl font-bold">Vous souhaitez utiliser Cabinet 360 ?</h2><p className="mt-1 text-sm text-white/85">Découvrez les offres et préparez votre demande d’abonnement.</p></div>
          <Link href={hasAccess ? "/mes-espaces" : "/abonnement"} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-[#006b42]">{hasAccess ? "Accéder à mes espaces" : "Découvrir les abonnements"} <ArrowRight size={16} /></Link>
        </section>
      </div>
    </main>
  );
}
