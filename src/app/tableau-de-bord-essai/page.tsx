import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Landmark } from "lucide-react";
import { getRegisteredTrial } from "@/lib/trial-requests";
import { workspaces } from "@/lib/workspaces";

export const metadata = { title: "Tableau de bord d’essai | Cabinet 360" };

export default async function TrialDashboard() {
  const trial = await getRegisteredTrial();
  if (!trial) redirect("/abonnement?offre=essai#demande");
  const expiration = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(trial.expiresAt);
  return <main className="min-h-screen bg-[#f5f7f4] text-[#203329]">
    <header className="border-b border-[#d9e4dc] bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
      <span className="flex items-center gap-2 font-extrabold"><Landmark size={20} /> Cabinet 360</span>
      <Link href="/decouvrir" className="font-bold text-[#006b42]">Catalogue</Link>
    </div></header>
    <section className="mx-auto max-w-7xl px-5 py-10">
      <div className="rounded-2xl bg-[#006b42] p-6 text-white">
        <p className="text-sm font-bold text-white/85">Essai gratuit actif</p>
        <h1 className="mt-2 text-3xl font-extrabold">Bienvenue, {trial.cabinet}</h1>
        <p className="mt-2">Votre demande est enregistrée. Essai de présentation disponible jusqu’au {expiration}.</p>
      </div>
      <h2 className="mt-8 text-2xl font-extrabold">Explorer les métiers</h2>
      <p className="mt-2 text-sm text-[#405449]">Les fiches présentent les outils disponibles. L’accès aux données et aux opérations du cabinet nécessite un compte sécurisé.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{workspaces.map((space, index) => <article key={space.slug} className="rounded-2xl border border-[#d9e4dc] bg-white p-5 shadow-sm">
        <p className="text-xs font-bold text-[#006b42]">MODULE {String(index + 1).padStart(2, "0")}</p>
        <h3 className="mt-2 text-xl font-bold">{space.title}</h3><p className="mt-2 text-sm text-[#405449]">{space.description}</p>
        <Link href={"/decouvrir#module-" + (index + 1)} className="mt-4 inline-flex items-center gap-2 font-bold text-[#006b42]">Découvrir les outils <ArrowRight size={16} /></Link>
      </article>)}</div>
    </section>
  </main>;
}
