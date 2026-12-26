import Link from "next/link";
import { ArrowLeft, Landmark } from "lucide-react";
import { OffersSection } from "@/components/public/OffersSection";
import { publicOffers } from "@/lib/public-offers";
import { TrialRequestForm } from "@/components/public/TrialRequestForm";
import { ESSAI_CABINET_JOURS, TRIAL_DAYS } from "@/lib/trial-duration";
import { GestionAbonnement } from "@/components/saas/GestionAbonnement";
import { AuthService } from "@/lib/auth";

export const metadata = { title: "Abonnement | Cabinet 360" };

export default async function SubscriptionPage({ searchParams }: { searchParams: Promise<{ offre?: string; paiement?: string; echec?: string; confirmation?: string }> }) {
  const sp = await searchParams;
  const selected = sp.offre;
  const offer = publicOffers.find(item => item.id === selected);
  // Un membre d'un cabinet connecté voit le formulaire d'essai avec un avertissement (l'essai ouvre un nouveau cabinet).
  const session = await AuthService.getSession().catch(() => null);
  const connecte = !!session?.cabinetId && session.role !== "CLIENT";
  return (
    <main className="min-h-screen bg-[#f6f7f5] text-[#192c25]">
      <header className="border-b border-[#dce4de] bg-white">
        <div className="mx-auto max-w-5xl px-5 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 font-extrabold"><span className="rounded-xl bg-[#006b42] p-2.5 text-white"><Landmark size={20} /></span> Cabinet 360</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 pt-6 sm:px-8"><Link href="/decouvrir" className="inline-flex items-center gap-2 text-sm font-bold text-[#006b42]"><ArrowLeft size={16} /> Catalogue métier</Link></div>
      <GestionAbonnement offreInitiale={selected} retourPaiement={sp.paiement} echec={sp.echec === "1"} />
      <OffersSection subscriptionPage />
      <div id="demande" className="mx-auto grid max-w-5xl items-start gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[0.85fr_1.15fr]">
        <section>
          <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">Abonnements</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Votre demande{offer ? " · " + offer.name : ""}</h1>
          <p className="mt-3 leading-7 text-[#506359]">Renseignez vos informations : vous accédez tout de suite à un espace de découverte pendant {TRIAL_DAYS} jours, puis l&apos;équipe ouvre votre cabinet avec {ESSAI_CABINET_JOURS} jours d&apos;essai complet de l&apos;offre Pro. Ensuite, sans abonnement, le cabinet continue en offre Gratuit, sans perte de données. Aucun paiement ne sera demandé sur cette page.</p>
        </section>
        <section className="rounded-2xl border border-[#dce4de] bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-bold">Démarrer l’essai gratuit de {TRIAL_DAYS} jours</h2>
          {sp.confirmation === "invalide" && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">Ce lien de confirmation n&apos;est plus valable : il a déjà servi ou l&apos;essai a expiré. Si vous avez déjà confirmé, ouvrez votre espace d&apos;essai depuis le navigateur où vous avez fait la demande, ou écrivez-nous.</p>}
          {sp.confirmation === "limite" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Trop de tentatives depuis cette connexion : réessayez dans une heure.</p>}
          {connecte && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Vous êtes connecté avec un cabinet déjà ouvert : l&apos;essai gratuit sert à ouvrir un nouveau cabinet. Pour en ouvrir un autre (ou le faire tester à un confrère), utilisez une autre adresse e-mail que celle de votre compte.</p>}
          <p className="mb-5 mt-1 text-sm text-[#506359]">Les champs marqués obligatoires sont nécessaires à votre demande.</p>
          <TrialRequestForm key={selected} initialOffer={offer?.id} />
        </section>
      </div>
    </main>
  );
}
