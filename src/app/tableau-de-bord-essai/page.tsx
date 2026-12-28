import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarDays, ClipboardList, Landmark, MessageSquare, ShieldCheck } from "lucide-react";
import { getRegisteredTrial, confirmationExigee } from "@/lib/trial-requests";
import { workspaces } from "@/lib/workspaces";
import { publicCatalogue } from "@/lib/public-catalogue";
import { TRIAL_DAYS } from "@/lib/trial-duration";

export const metadata = { title: "Poste du collaborateur | Cabinet 360" };

export default async function TrialDashboard() {
  const trial = await getRegisteredTrial();
  if (!trial) redirect("/abonnement?offre=essai#demande");
  if (confirmationExigee() && !trial.emailConfirmeLe) {
    return <main className="grid min-h-screen place-items-center bg-[#f3f6f4] px-4 text-[#172b24]"><div className="max-w-md rounded-2xl border border-[#d5e1d9] bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-extrabold">Confirmez votre adresse</h1>
      <p className="mt-3 text-[#52665e]">Un lien de confirmation a été envoyé à <b>{trial.email}</b>. Ouvrez-le pour accéder à votre espace d&apos;essai. Pensez à regarder dans les courriers indésirables.</p>
      <Link href="/abonnement" className="mt-5 inline-block font-bold text-[#006b42]">Retour à l&apos;abonnement</Link></div></main>;
  }
  const expiration = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(trial.expiresAt);
  const priorities = [
    { title: "Préparer les obligations fiscales", detail: "Fiscalité · Exemple de priorité", href: "/decouvrir#module-7", icon: CalendarDays },
    { title: "Organiser les dossiers clients", detail: "Relation client · Exemple de priorité", href: "/decouvrir#module-2", icon: MessageSquare },
    { title: "Préparer la revue des travaux", detail: "Production · Exemple de priorité", href: "/decouvrir#module-5", icon: ClipboardList },
  ];
  return <main className="min-h-screen bg-[#f3f6f4] text-[#172b24] lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
    <aside className="bg-[#123d34] px-4 py-5 text-[#e0eee8] lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
      <Link href="/" className="flex items-center gap-2 px-2 text-xl font-extrabold text-white"><Landmark size={23} /> Cabinet 360</Link>
      <p className="mb-2 mt-6 px-2 text-xs font-bold tracking-widest text-[#b5d2c4]">ESPACE DE TRAVAIL</p>
      <nav aria-label="Métiers du collaborateur" className="flex flex-wrap gap-1 lg:grid">
        <Link href="/tableau-de-bord-essai" aria-current="page" className="rounded-lg bg-[#285d50] px-3 py-2.5 font-bold text-white">Aujourd’hui</Link>
        {workspaces.map((space, index) => <Link key={space.slug} href={"/decouvrir#module-" + (index + 1)} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#e0eee8] hover:bg-[#285d50]">{space.title}</Link>)}
      </nav>
      <Link href="/abonnement" className="mt-5 block rounded-lg border border-[#689185] px-3 py-2 text-sm font-bold text-white">Abonnements</Link>
    </aside>
    <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-8 lg:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d5e1d9] pb-4 text-sm text-[#52665e]">
        <span className="font-semibold">{trial.cabinet} · Espace d’essai</span><span className="rounded-full bg-[#dcefe2] px-3 py-1.5 font-bold text-[#006b42]">Essai {TRIAL_DAYS} jours</span>
      </header>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl">Bienvenue, {trial.name}</h1>
      {trial.emailConfirmeLe && <div className="mt-4 rounded-2xl border border-[#9fd3b5] bg-[#e9f7ef] p-4 text-sm text-[#14432f]">
        <b>{trial.statut === "CONVERTIE" ? "Votre cabinet de démonstration est prêt." : "Votre cabinet de démonstration est en préparation."}</b>{" "}
        Vous recevrez à <b>{trial.email}</b> un e-mail « Invitation à rejoindre » pour choisir votre mot de passe (comptez une à deux minutes, et regardez les indésirables). Vous y trouverez des dossiers fictifs complets — comptabilité, paie, missions, factures — sur lesquels travailler librement, et que personne d&apos;autre ne voit.{" "}
        <Link href="/login" className="font-bold text-[#006b42] underline">Se connecter</Link>
      </div>}
      <p className="mt-2 text-[#52665e]">Votre poste du collaborateur, organisé par métier.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[["Statut", "Essai actif"], ["Fin de l’essai", expiration], ["Modules métier", String(publicCatalogue.length)]].map(([label, value]) => <div key={label} className="rounded-xl border border-[#d5e1d9] bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-[#52665e]">{label}</p><p className="mt-2 text-xl font-extrabold text-[#194d3d]">{value}</p>
        </div>)}
      </div>
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <section className="rounded-2xl border border-[#d5e1d9] bg-white p-5 shadow-sm">
          <h2 className="text-xl font-extrabold">Priorités du jour</h2>
          <p className="mt-1 text-sm text-[#52665e]">Exemples pour découvrir le poste de travail.</p>
          <div className="mt-4 divide-y divide-[#e4ebe7]">{priorities.map(({ title, detail, href, icon: Icon }) => <Link key={title} href={href} className="flex items-center gap-3 py-4 hover:text-[#006b42]">
            <span className="rounded-lg bg-[#e4f0e9] p-2.5 text-[#006b42]"><Icon size={20} /></span>
            <span className="flex-1"><span className="block font-bold">{title}</span><span className="mt-1 block text-xs text-[#52665e]">{detail}</span></span><ArrowRight size={17} />
          </Link>)}</div>
        </section>
        <section className="rounded-2xl border border-[#d5e1d9] bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><ShieldCheck size={20} className="text-[#006b42]" /> Votre espace d’essai</h2>
          <p className="mt-2 text-sm leading-6 text-[#52665e]">Découvrez les outils des douze métiers. Les données et opérations du cabinet nécessitent un compte sécurisé.</p>
          <Link href="/decouvrir#boite-a-outils" className="mt-4 inline-flex items-center gap-2 font-bold text-[#006b42]">Explorer la boîte à outils <ArrowRight size={17} /></Link>
        </section>
      </div>
      <section className="mt-7"><h2 className="text-xl font-extrabold">Accès aux métiers</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{workspaces.map((space, index) => <Link key={space.slug} href={"/decouvrir#module-" + (index + 1)} className="rounded-xl border border-[#d5e1d9] bg-white p-4 shadow-sm hover:border-[#006b42]">
          <span className="text-xs font-bold text-[#006b42]">MODULE {String(index + 1).padStart(2, "0")}</span><span className="mt-1 flex items-center justify-between gap-2 font-bold">{space.title}<ArrowRight size={16} /></span>
        </Link>)}</div>
      </section>
    </div>
  </main>;
}
