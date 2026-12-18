"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { MODULES_OUTILS, NOMBRE_OUTILS } from "@/lib/catalogue-outils";
import { ancreModule } from "@/components/home/ApercuOutils";

// ─────────────────────────────────────────────────────────────────────────────
// Tous les outils de Cabinet 360, module par module, avec une recherche :
// à quoi sert chaque outil et comment s'en servir. Page publique, à montrer
// aux cabinets et à leurs clients.
// ─────────────────────────────────────────────────────────────────────────────

const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function CatalogueOutils() {
  const [q, setQ] = useState("");
  const modules = useMemo(() => {
    const t = plat(q.trim());
    if (!t) return MODULES_OUTILS;
    return MODULES_OUTILS.map((m) => ({ ...m, outils: m.outils.filter((o) => plat(`${o.nom} ${o.sert} ${o.usage} ${m.titre}`).includes(t)) })).filter((m) => m.outils.length);
  }, [q]);
  const trouves = modules.reduce((s, m) => s + m.outils.length, 0);

  return (
    <>
      <section className="px-5 sm:px-8 pt-12 pb-6">
        <div className="max-w-6xl mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#006B3F]">La boîte à outils</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B]">Les {NOMBRE_OUTILS} outils de Cabinet 360</h1>
          <p className="mt-3 max-w-3xl text-stone-600 leading-relaxed">
            Tout ce que votre cabinet et vos clients peuvent utiliser, rangé en douze modules : à quoi sert chaque outil, et comment s&apos;en servir.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <label className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un outil : paie, Wave, audit, relances…" aria-label="Chercher un outil" className="w-full rounded-lg border border-stone-300 bg-[#FFFFFF] py-2.5 pl-9 pr-3 text-sm text-[#18181B] outline-none focus:border-[#006B3F]" />
            </label>
            {q && <span className="text-sm text-stone-500">{trouves} outil(s) trouvé(s)</span>}
          </div>
          <nav aria-label="Modules" className="mt-5 flex flex-wrap gap-2">
            {MODULES_OUTILS.map((m, i) => (
              <a key={m.titre} href={`#${ancreModule(m.titre)}`} className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-stone-700 hover:border-stone-400">
                <span className="h-2 w-2 rounded-full" style={{ background: m.couleur }} />
                {String(i + 1).padStart(2, "0")} {m.titre}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="px-5 sm:px-8 pb-16">
        <div className="max-w-6xl mx-auto space-y-10">
          {modules.length === 0 && <p className="text-stone-600">Aucun outil ne correspond à « {q} ».</p>}
          {modules.map((m) => {
            const rang = MODULES_OUTILS.findIndex((x) => x.titre === m.titre) + 1;
            return (
              <div key={m.titre} id={ancreModule(m.titre)} className="scroll-mt-24">
                <div className="flex flex-wrap items-center gap-3 rounded-xl px-5 py-4" style={{ background: m.couleur }}>
                  <span className="text-2xl font-bold text-[#FFFFFF]">{String(rang).padStart(2, "0")}</span>
                  <div>
                    <h2 className="text-xl font-bold text-[#FFFFFF]">{m.titre}</h2>
                    <p className="text-sm text-[#FFFFFFD9]">{m.intro}</p>
                  </div>
                  <span className="ml-auto text-sm font-semibold text-[#FFFFFFCC]">{m.outils.length} outils</span>
                </div>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {m.outils.map((o) => (
                    <article key={o.nom} id={`${ancreModule(m.titre)}-${ancreModule(o.nom)}`} className="scroll-mt-24 rounded-xl border border-stone-200 bg-[#FFFFFF] p-5">
                      <h3 className="font-bold text-[#18181B]">{o.nom}</h3>
                      <p className="mt-2 text-sm text-stone-700 leading-relaxed">{o.sert}</p>
                      <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#006B3F]">Comment s&apos;en servir</p>
                      <p className="mt-1 text-sm text-stone-600 leading-relaxed">{o.usage}</p>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="rounded-xl border border-[#006B3F33] bg-[#EEF5F0] p-6 text-center">
            <p className="font-semibold text-[#18181B]">Envie de les essayer sur l&apos;un de vos dossiers ?</p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <Link href="/login" className="rounded-lg bg-[#006B3F] px-4 py-2 text-sm font-semibold text-[#FFFFFF]">Ouvrir mon espace</Link>
              <Link href="/tarifs" className="rounded-lg border border-[#006B3F] px-4 py-2 text-sm font-semibold text-[#006B3F]">Voir les tarifs</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
