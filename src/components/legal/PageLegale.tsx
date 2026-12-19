import Link from "next/link";
import type { ReactNode } from "react";

// Mise en page commune des pages légales publiques.
// Les mentions entre crochets restent à compléter par l'éditeur avant publication définitive.
export const MAJ_LEGALE = "18 décembre 2026";

export function PageLegale({ titre, chapeau, children }: { titre: string; chapeau: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#27272A]">
      <header className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-bold text-[#006B3F]">CABINET<span className="text-[#F29400]">360</span></Link>
          <nav className="flex gap-4 text-sm text-[#57534E]">
            <Link href="/conditions">Conditions</Link><Link href="/confidentialite">Confidentialité</Link><Link href="/accord-traitement">Traitement des données</Link><Link href="/mentions-legales">Mentions légales</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold text-[#18181B]">{titre}</h1>
        <p className="mt-2 text-sm text-[#57534E]">Version du {MAJ_LEGALE}. {chapeau}</p>
        <div className="legal mt-8 space-y-6 text-[15px] leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#18181B] [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-2">{children}</div>
        <p className="mt-12 border-t border-[#E7E5E4] pt-4 text-xs text-[#78716C]">Questions : [adresse de contact à compléter]. <Link href="/securite" className="underline">Sécurité et confidentialité</Link></p>
      </main>
    </div>
  );
}
