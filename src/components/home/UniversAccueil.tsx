import Link from "next/link";
import { ArrowRight, Route } from "lucide-react";
import { FAMILLES, NOMBRE_ECRANS_UNIVERS, PARCOURS, UNIVERS, ecranUnivers } from "@/lib/navigation/univers";
import { IconeUnivers } from "@/components/univers/IconeUnivers";

/** Le classement de l'application, présenté tel quel aux visiteurs : mêmes univers, mêmes libellés. */
export function UniversAccueil() {
  return (
    <section id="univers" className="scroll-mt-20 border-y border-[#dce4de] bg-[#f9f5ec]" aria-labelledby="univers-titre">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <p className="text-xs font-bold uppercase tracking-widest text-[#006b42]">L&apos;application</p>
        <h2 id="univers-titre" className="mt-2 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl">{UNIVERS.length} univers métier, rangés comme travaille un cabinet</h2>
        <p className="mt-3 max-w-3xl text-[#506359]">Le cœur du métier d&apos;abord, puis le cabinet et ses clients, puis tout ce qui va plus loin. {NOMBRE_ECRANS_UNIVERS} écrans, chacun à deux clics, et des parcours guidés pour les travaux de tous les jours.</p>

        {FAMILLES.filter((f) => f.id === "coeur").map((f) => (
          <div key={f.id} className="mt-10">
            <h3 className="text-lg font-bold">{f.titre}</h3>
            <p className="text-sm text-[#506359]">{f.sousTitre}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {UNIVERS.filter((u) => u.famille === f.id).map((u) => (
                <article key={u.id} className="rounded-2xl border border-[#dce4de] bg-white p-4 shadow-sm" style={{ borderTopColor: u.couleur, borderTopWidth: 3 }}>
                  <div className="flex items-center gap-3"><IconeUnivers nom={u.icone} couleur={u.couleur} taille={20} /><h4 className="font-bold leading-snug">{u.titre}</h4></div>
                  <p className="mt-2 text-sm leading-5 text-[#506359]">{u.accroche}</p>
                  <ul className="mt-3 space-y-1 text-xs text-[#334155]">{u.essentiels.slice(0, 3).map((h) => <li key={h} className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full" style={{ background: u.couleur }} />{ecranUnivers(h)?.label}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        ))}

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {FAMILLES.filter((f) => f.id === "cabinet" || f.id === "plus").map((f) => (
            <div key={f.id} className="rounded-2xl border border-[#dce4de] bg-white p-5">
              <h3 className="text-lg font-bold">{f.titre}</h3>
              <p className="text-sm text-[#506359]">{f.sousTitre}</p>
              <ul className="mt-4 space-y-3">
                {UNIVERS.filter((u) => u.famille === f.id).map((u) => (
                  <li key={u.id} className="flex items-start gap-3">
                    <IconeUnivers nom={u.icone} couleur={u.couleur} taille={16} />
                    <div><h4 className="font-bold leading-snug">{u.titre}</h4><p className="text-sm leading-5 text-[#506359]">{u.accroche}</p></div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-2xl border border-[#dce4de] bg-white p-5 sm:p-6">
          <h3 className="flex items-center gap-2 text-lg font-bold"><Route size={19} className="text-[#006b42]" /> Je veux… : {PARCOURS.length} parcours guidés pas à pas</h3>
          <p className="text-sm text-[#506359]">Chaque étape ouvre le bon écran et indique la suivante. Personne n&apos;a besoin d&apos;une formation compliquée.</p>
          <ul className="mt-4 flex flex-wrap gap-2">{PARCOURS.map((p) => <li key={p.id} className="rounded-full border border-[#dce4de] bg-[#f6f7f5] px-3 py-1.5 text-sm font-semibold">{p.titre}</li>)}</ul>
        </div>
        <Link href="/decouvrir" className="mt-6 inline-flex items-center gap-2 font-bold text-[#006b42]">Voir le détail de tous les outils <ArrowRight size={17} /></Link>
      </div>
    </section>
  );
}
