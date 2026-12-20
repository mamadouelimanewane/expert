import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { ArrowLeft, ArrowRight, Landmark } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { hasCatalogueTrial } from "@/lib/catalogue-trial";
import { workspaces } from "@/lib/workspaces";
import { workspaceHref } from "@/lib/workspaces";
import { publicCatalogue } from "@/lib/public-catalogue";

export const metadata = { title: "Mes espaces métier | Cabinet 360" };

export default async function MyWorkspacesPage() {
  const trial = await hasCatalogueTrial();
  const session = await getServerSession(authOptions);
  if (!trial && !session?.user) redirect("/abonnement");
  return <main className="min-h-screen bg-[#f5f7f4] text-[#203329]">
    <header className="border-b border-[#d9e4dc] bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
        <Link href="/decouvrir" className="inline-flex items-center gap-2 font-bold text-[#006b42]"><ArrowLeft size={17} /> Catalogue public</Link>
        <span className="inline-flex items-center gap-2 font-extrabold"><Landmark size={20} /> Cabinet 360</span>
      </div>
    </header>
    <section className="mx-auto max-w-7xl px-5 py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">{trial ? "Essai gratuit actif" : "Espace cabinet"}</p>
      <h1 className="mt-2 text-4xl font-extrabold">Mes espaces métier</h1>
      <p className="mt-3 text-[#405449]">Choisissez un métier pour découvrir son espace et ses outils.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {workspaces.map((space, index) => <article key={space.slug} className="flex flex-col rounded-2xl border border-[#d9e4dc] bg-white p-5 shadow-sm">
          <p className="text-xs font-bold text-[#006b42]">MODULE {String(index + 1).padStart(2, "0")}</p>
          <h2 className="mt-2 text-xl font-extrabold">{space.title}</h2>
          <p className="mb-5 mt-2 text-sm leading-6 text-[#405449]">{space.description}</p>
          <Link href={session?.user ? workspaceHref(publicCatalogue[index].workspace, space.slug) : "/login?retour=" + encodeURIComponent(workspaceHref(publicCatalogue[index].workspace, space.slug))} className="mt-auto inline-flex items-center justify-between rounded-xl bg-[#006b42] px-4 py-3 font-bold text-white hover:bg-[#005535]">Ouvrir cet espace <ArrowRight size={17} /></Link>
        </article>)}
      </div>
    </section>
  </main>;
}
