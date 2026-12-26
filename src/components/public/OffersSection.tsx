import Link from "next/link";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { publicOffers } from "@/lib/public-offers";
import { StartTrial } from "@/components/public/StartTrial";
import { TRIAL_DAYS } from "@/lib/trial-duration";
import { TELEPHONE_AFFICHE, TELEPHONE_LIEN, WHATSAPP_LIEN } from "@/lib/contact";

/** `accueil` : version courte de la page d'accueil, sans le bloc d'essai (porté par l'appel final de la page). */
export function OffersSection({ subscriptionPage = false, accueil = false }: { subscriptionPage?: boolean; accueil?: boolean }) {
  return <section id="tarifs" className="bg-[#f0f5ef] text-[#192c25]">
    <div className={"mx-auto max-w-7xl px-5 sm:px-8 " + (accueil ? "py-12 lg:py-14" : "py-12 lg:py-16")}>
      <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">Tarifs de lancement · HT</p>
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Les abonnements Cabinet 360</h2>
      <p className="mt-3 max-w-3xl text-[#405449]">Comparez les offres selon votre activité. Tarifs par utilisateur et par mois. Le paiement annuel correspond à deux mois offerts.</p>
      <div className="mt-8 grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {publicOffers.map(offer => <article key={offer.id} className={"flex flex-col rounded-2xl border bg-white p-5 shadow-sm " + ("featured" in offer ? "border-[#006b42] ring-2 ring-[#006b42]/20" : "border-[#d1ded4]")}>
          <div className={accueil ? "min-h-16" : "min-h-24"}><h3 className="text-xl font-extrabold">{offer.name}</h3><p className="mt-1 text-sm text-[#506359]">{offer.audience}</p></div>
          <p className="mt-3 text-2xl font-extrabold text-[#006b42]">{offer.price}</p>
          {offer.id !== "gratuit" && <p className="text-xs text-[#506359]">par utilisateur / mois</p>}
          <p className="mt-2 text-xs font-semibold text-[#405449]">{offer.annual}</p>
          <ul className="my-5 flex-1 space-y-2 border-t border-[#dce4de] pt-4">{offer.features.map(feature => <li key={feature} className="flex gap-2 text-sm leading-5"><Check size={16} className="mt-0.5 shrink-0 text-[#006b42]" />{feature}</li>)}</ul>
          <Link href={subscriptionPage ? "/abonnement?offre=" + offer.id + "#demande" : "/abonnement?offre=" + offer.id + "#demande"} className="inline-flex items-center justify-between gap-2 rounded-xl bg-[#006b42] px-4 py-3 text-sm font-bold text-white hover:bg-[#005535]">{offer.id === "gratuit" ? "Commencer gratuitement" : "Choisir cette offre"} <ArrowRight size={16} /></Link>
        </article>)}
      </div>
      <p className="mt-4 text-sm text-[#405449]">Grands groupes et réseaux de cabinets · Offre sur devis : appelez le <a href={TELEPHONE_LIEN} className="font-bold text-[#006b42]">{TELEPHONE_AFFICHE}</a> ou <a href={WHATSAPP_LIEN} target="_blank" rel="noopener noreferrer" className="font-bold text-[#006b42]">écrivez-nous sur WhatsApp</a>.</p>
      {!accueil && <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#dcefe2] p-6">
        <div><h3 className="flex items-center gap-2 text-2xl font-extrabold"><Sparkles size={22} className="text-[#006b42]" /> Essai gratuit · {TRIAL_DAYS} jours</h3>
          <p className="mt-2 text-sm text-[#405449]">Explorez les espaces métier en présentation. Une connexion cabinet est nécessaire pour consulter les données.</p></div>
        <StartTrial />
      </div>}
    </div>
  </section>;
}
