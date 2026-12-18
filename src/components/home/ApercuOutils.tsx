import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MODULES_OUTILS, NOMBRE_OUTILS } from "@/lib/catalogue-outils";

// ─────────────────────────────────────────────────────────────────────────────
// Page d'accueil : tous les outils de l'application, module par module, en un
// coup d'œil. Chaque nom mène à sa fiche détaillée sur la page « Les outils ».
// ─────────────────────────────────────────────────────────────────────────────

export const ancreModule = (titre: string) =>
  titre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function ApercuOutils() {
  return (
    <section id="outils" aria-labelledby="outils-titre" className="px-5 sm:px-8 py-12 bg-[#FFFFFF] border-t border-stone-200">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">La boîte à outils</p>
            <h2 id="outils-titre" className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
              {NOMBRE_OUTILS} outils prêts à l&apos;emploi
            </h2>
            <p className="mt-2 text-sm text-stone-600 leading-relaxed">
              Tout ce que votre cabinet et vos clients peuvent utiliser, rangé dans les douze modules. Cliquez sur un outil pour savoir à quoi il sert et comment s&apos;en servir.
            </p>
          </div>
          <Link href="/outils" className="inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#27272A]">
            Découvrir tous les outils <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULES_OUTILS.map((m, i) => (
            <div key={m.titre} className="rounded-xl border border-stone-200 bg-[#FAF9F7] p-4">
              <Link href={`/outils#${ancreModule(m.titre)}`} className="flex items-center gap-2.5 group">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold text-[#FFFFFF]" style={{ background: m.couleur }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-sm font-bold text-[#18181B] group-hover:underline">{m.titre}</span>
                <span className="ml-auto text-[11px] text-stone-500">{m.outils.length} outils</span>
              </Link>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {m.outils.map((o) => (
                  <li key={o.nom}>
                    <Link href={`/outils#${ancreModule(m.titre)}-${ancreModule(o.nom)}`} className="inline-block rounded border border-stone-200 bg-[#FFFFFF] px-2 py-0.5 text-[12px] text-stone-700 hover:border-stone-400 hover:text-[#18181B]">
                      {o.nom}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
