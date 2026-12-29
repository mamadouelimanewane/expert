import Link from "next/link";
import { ArrowRight, ChevronDown, Landmark, Menu, MessageCircle, Phone } from "lucide-react";
import { CabinetHeroVideo } from "@/components/public/CabinetHeroVideo";
import { OffersSection } from "@/components/public/OffersSection";
import { ApercuProduit } from "@/components/home/ApercuProduit";
import { UniversAccueil } from "@/components/home/UniversAccueil";
import { AgentsAccueil } from "@/components/home/AgentsAccueil";
import { ClientsOnglets } from "@/components/home/ClientsOnglets";
import { FaqAccueil } from "@/components/home/FaqAccueil";
import { BoutonDemonstration } from "@/components/home/BoutonDemonstration";
import { FactureElectroniqueAccueil } from "@/components/home/FactureElectroniqueAccueil";
import { TemoignagesAccueil } from "@/components/home/TemoignagesAccueil";
import { NOMBRE_ECRANS_UNIVERS, PARCOURS, UNIVERS } from "@/lib/navigation/univers";
import { TELEPHONE_AFFICHE, TELEPHONE_LIEN, WHATSAPP_LIEN } from "@/lib/contact";

// Page d'accueil publique : une action principale (l'essai gratuit), la puissance visible dès le
// premier écran, puis dans l'ordre : l'application (univers et parcours), les agents IA et leurs
// garanties, les types de clients (onglets), les tarifs, les questions fréquentes et un dernier appel.

const ESSAI = "/abonnement?offre=essai#demande";
const ecransArrondis = Math.floor(NOMBRE_ECRANS_UNIVERS / 10) * 10;

const NAV = [
  { href: "#univers", label: "L'application" },
  { href: "#facture-electronique", label: "Facture électronique" },
  { href: "#agents", label: "Agents IA" },
  { href: "#clients", label: "Vos clients" },
  { href: "#tarifs", label: "Tarifs" },
  { href: "#questions", label: "Questions" },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f6f7f5] text-[#192c25]">
      <header className="sticky top-0 z-30 border-b border-[#dce4de] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Cabinet 360, accueil">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#006b42] text-white"><Landmark size={20} /></span>
            <span className="text-lg font-extrabold tracking-tight sm:text-xl">Cabinet<span className="text-[#006b42]">360</span></span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-[#40544a] lg:flex" aria-label="Navigation publique">
            {NAV.map((n) => <a key={n.href} href={n.href} className="hover:text-[#006b42]">{n.label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="hidden rounded-xl px-3 py-2.5 text-sm font-bold text-[#006b42] hover:bg-[#e8f3eb] sm:inline-flex">Se connecter</Link>
            <Link href={ESSAI} className="rounded-xl bg-[#006b42] px-3.5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#005535]">Essai gratuit<span className="hidden sm:inline"> 30 jours</span></Link>
            <details className="relative lg:hidden">
              <summary className="cursor-pointer list-none rounded-lg border border-[#dce4de] p-2" aria-label="Menu"><Menu size={20} /></summary>
              <nav className="absolute right-0 z-10 mt-2 grid w-48 gap-3 rounded-xl border border-[#dce4de] bg-white p-4 text-sm font-semibold shadow-lg">
                {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
                <Link href="/login" className="border-t border-[#dce4de] pt-3 text-[#006b42]">Se connecter</Link>
              </nav>
            </details>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-[#10281e] text-white" aria-label="Présentation de Cabinet 360">
        <CabinetHeroVideo />
        <div className="hero-cabinet-overlay absolute inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto flex min-h-[560px] max-w-7xl flex-col justify-center px-5 pb-14 pt-[260px] sm:min-h-[600px] sm:px-8 sm:pt-24 lg:min-h-[640px] lg:py-20">
          <div className="max-w-2xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#163c2d]/80 px-4 py-2 text-xs font-bold tracking-wide text-[#e4f8e9]">
              <span className="h-2 w-2 rounded-full bg-[#ffc56b]" /> Pour les cabinets d&apos;expertise comptable de l&apos;espace OHADA
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">Le cabinet d&apos;expertise, réuni dans un seul espace.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/90 sm:text-lg">Tenue, clôture, fiscalité, paie, audit et conseil : tous vos dossiers, rangés par métier, avec des agents IA qui préparent le travail et vous laissent décider.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={ESSAI} className="inline-flex items-center gap-2 rounded-xl bg-[#a8e5b8] px-5 py-3.5 font-extrabold text-[#123321] shadow-lg hover:bg-[#c3f2ce]">Démarrer l&apos;essai gratuit <ArrowRight size={18} /></Link>
              <BoutonDemonstration className="inline-flex items-center gap-2 rounded-xl border border-white/55 bg-[#183a2b]/80 px-5 py-3.5 font-bold text-white hover:bg-[#24543c] disabled:opacity-70" libelle="Visiter la démonstration" />
              <a href="#apercu" className="inline-flex items-center gap-1.5 px-2 py-3.5 text-sm font-bold text-white/90 underline-offset-4 hover:underline">Voir l&apos;application <ChevronDown size={16} /></a>
            </div>
            <p className="mt-3 text-sm text-white/75">30 jours, toutes les fonctions, dans votre propre cabinet déjà rempli de dossiers d&apos;exemple. Sans moyen de paiement. Ou visitez tout de suite la démonstration, sans compte. Déjà client ? <Link href="/login" className="font-bold text-white underline underline-offset-2">Se connecter</Link></p>
          </div>
          <dl className="mt-10 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { v: String(UNIVERS.length), l: "univers métier" },
              { v: `${ecransArrondis}+`, l: "écrans" },
              { v: String(PARCOURS.length), l: "parcours guidés" },
              { v: "3", l: "référentiels : SYSCOHADA, SYCEBNL, public" },
            ].map((x) => (
              <div key={x.l} className="rounded-xl border border-white/20 bg-[#10281e]/70 px-3 py-2.5 backdrop-blur-sm">
                <dt className="sr-only">{x.l}</dt>
                <dd><span className="block text-2xl font-extrabold">{x.v}</span><span className="block text-[11px] leading-4 text-white/80">{x.l}</span></dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="apercu" className="scroll-mt-20 bg-white" aria-labelledby="apercu-titre">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">Simple dès la première minute</p>
            <h2 id="apercu-titre" className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Ouvrez l&apos;application, dites ce que vous voulez faire</h2>
            <ul className="mt-6 space-y-4">
              {[
                { t: "Une recherche sur tous les écrans", d: "Tapez « TVA », « liasse » ou « paie » : l'écran s'ouvre, avec ses voisins du même univers." },
                { t: "Des parcours guidés « Je veux… »", d: "Tenir un dossier, clôturer, déclarer la TVA, faire la paie : chaque étape ouvre le bon écran et indique la suivante." },
                { t: "Des agents qui préparent, vous qui décidez", d: "L'analyste relève les points d'attention de chaque dossier ; ses chiffres sont revérifiés dans les écritures." },
              ].map((x, i) => (
                <li key={x.t} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#006b42] text-sm font-bold text-white">{i + 1}</span>
                  <div><h3 className="font-bold">{x.t}</h3><p className="text-sm leading-6 text-[#506359]">{x.d}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <ApercuProduit />
        </div>
      </section>

      <UniversAccueil />
      <FactureElectroniqueAccueil />
      <AgentsAccueil />
      <ClientsOnglets />
      <TemoignagesAccueil />
      <OffersSection accueil />
      <FaqAccueil />

      <section className="bg-[#006b42] text-white" aria-labelledby="final-titre">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 py-12 sm:px-8">
          <div className="max-w-2xl">
            <h2 id="final-titre" className="text-2xl font-extrabold text-white sm:text-3xl">Essayez Cabinet 360 sur vos propres dossiers</h2>
            <p className="mt-2 text-white/85">Trente jours pour découvrir les univers, les parcours guidés et les agents, avec l&apos;accompagnement de l&apos;Académie.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={ESSAI} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3.5 font-extrabold text-[#006b42] hover:bg-[#e8f3eb]">Démarrer l&apos;essai gratuit <ArrowRight size={18} /></Link>
            <a href={WHATSAPP_LIEN} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border-2 border-white/70 px-5 py-3.5 font-bold text-white hover:bg-[#005535]"><MessageCircle size={18} /> Nous écrire sur WhatsApp</a>
          </div>
          <p className="w-full text-sm text-white/85">Une question avant de vous lancer ? Appelez-nous au <a href={TELEPHONE_LIEN} className="font-bold text-white underline underline-offset-2">{TELEPHONE_AFFICHE}</a> ou écrivez-nous sur WhatsApp.</p>
        </div>
      </section>

      <footer id="ecosysteme" className="mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-5 py-8 text-sm text-[#506359] sm:px-8">
        <span className="mr-auto font-bold text-[#192c25]">Cabinet 360</span>
        <a href={WHATSAPP_LIEN} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#006b42]"><MessageCircle size={15} /> WhatsApp</a><a href={TELEPHONE_LIEN} className="inline-flex items-center gap-1"><Phone size={15} /> {TELEPHONE_AFFICHE}</a>
        <Link href="/decouvrir">Catalogue des outils</Link><Link href="/tarifs">Tarifs</Link><Link href="/abonnement">Abonnement</Link><Link href="/login">Se connecter</Link>
        <span className="flex w-full flex-wrap gap-4 border-t border-[#dce4de] pt-4 text-xs"><Link href="/conditions">Conditions d&apos;utilisation</Link><Link href="/mentions-legales">Mentions légales</Link><Link href="/confidentialite">Confidentialité</Link><Link href="/securite">Sécurité</Link></span>
      </footer>
    </main>
  );
}
