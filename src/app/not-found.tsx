import Link from "next/link";
import { Logo } from "@/components/marque/Logo";

export const metadata = { title: "Page introuvable — Cabinet 360" };

/** Page 404 : adresse inexistante ou écran retiré. */
export default function Introuvable() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6 py-16">
      <div className="max-w-md text-center">
        <div className="flex justify-center"><Logo taille="md" /></div>
        <p className="mt-8 text-sm font-semibold uppercase tracking-wide text-[#0b5e3c]">Erreur 404</p>
        <h1 className="mt-2 text-2xl font-extrabold text-[#0f1e17]">Cette page n&apos;existe pas</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          L&apos;adresse est peut-être mal saisie, ou l&apos;écran a été déplacé. Retrouvez ce que vous cherchez depuis l&apos;accueil, ou avec la recherche de l&apos;application.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-xl bg-[#0b5e3c] px-4 py-2.5 text-sm font-bold text-[#FFFFFF]">Retour à l&apos;accueil</Link>
          <Link href="/bi" className="rounded-xl border border-[#e3e8e5] px-4 py-2.5 text-sm font-bold text-[#0f1e17]">Ouvrir mon espace</Link>
        </div>
      </div>
    </main>
  );
}
