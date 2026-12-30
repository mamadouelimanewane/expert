"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Route, Search, X } from "lucide-react";
import { FAMILLES, NOMBRE_ECRANS_UNIVERS, PARCOURS, UNIVERS, chercherEcrans, ecranUnivers, nombreEcrans, universParId } from "@/lib/navigation/univers";
import { IconeUnivers } from "./IconeUnivers";
import { useLangue } from "@/components/i18n/useLangue";
import { demarrerParcours } from "./parcours-actif";

/**
 * Centre des univers : toute l'application d'un coup d'œil, rangée par métier.
 * - une recherche unique sur tous les écrans (libellé, description, univers) ;
 * - « Je veux… » : les parcours guidés les plus courants ;
 * - les univers, du cœur de métier aux paramètres, avec leurs écrans essentiels.
 */
export function CentreUnivers({ variante = "complet" }: { variante?: "accueil" | "complet" }) {
  const { t } = useLangue();
  const [q, setQ] = useState("");
  const resultats = useMemo(() => chercherEcrans(q, 14), [q]);
  const parcoursAffiches = variante === "accueil" ? PARCOURS.slice(0, 6) : PARCOURS;

  return (
    <div className="space-y-10">
      <section aria-label="Cabinet 360 en chiffres" className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Tout Cabinet 360, rangé par métier</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Que voulez-vous faire ?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Cherchez un écran, suivez un parcours guidé ou ouvrez un univers : chaque fonction est à deux clics.</p>
          </div>
          <dl className="flex gap-6 text-center">
            <div><dt className="text-[11px] font-semibold text-muted-foreground">Univers</dt><dd className="text-2xl font-extrabold">{UNIVERS.length}</dd></div>
            <div><dt className="text-[11px] font-semibold text-muted-foreground">Écrans</dt><dd className="text-2xl font-extrabold">{NOMBRE_ECRANS_UNIVERS}</dd></div>
            <div><dt className="text-[11px] font-semibold text-muted-foreground">Parcours</dt><dd className="text-2xl font-extrabold">{PARCOURS.length}</dd></div>
          </dl>
        </div>
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Ex. : TVA, rapprochement bancaire, paie, liasse, lettre de mission…" aria-label="Chercher un écran"
            className="w-full rounded-2xl border border-border bg-background py-3.5 pl-12 pr-12 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Effacer la recherche" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-muted"><X size={16} /></button>}
        </div>
        {q.trim() && (
          <div className="mt-3" aria-live="polite">
            {resultats.length === 0
              ? <p className="text-sm text-muted-foreground">Aucun écran ne porte ce nom. <Link href={`/aide?q=${encodeURIComponent(q.trim())}`} className="font-bold text-primary">Poser la question à l&apos;assistant d&apos;aide</Link>, ou parcourez les univers ci-dessous.</p>
              : <ul className="grid gap-2 sm:grid-cols-2">
                  {resultats.map((r) => { const u = universParId(r.univers)!; return (
                    <li key={r.href}>
                      <Link href={r.href} className="flex items-start gap-3 rounded-xl border border-border px-3 py-2.5 hover:border-primary hover:bg-primary/5">
                        <IconeUnivers nom={u.icone} couleur={u.couleur} taille={16} />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{r.label}</span>
                          <span className="block truncate text-xs text-muted-foreground">{t(u.titre)} › {t(r.groupe)}{r.desc ? ` — ${r.desc}` : ""}</span>
                        </span>
                      </Link>
                    </li>); })}
                </ul>}
          </div>
        )}
      </section>

      <section aria-labelledby="titre-parcours">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="titre-parcours" className="flex items-center gap-2 text-xl font-bold"><Route size={20} className="text-primary" /> Je veux…</h2>
            <p className="text-sm text-muted-foreground">Des parcours pas à pas : chaque étape ouvre le bon écran et vous indique la suivante.</p>
          </div>
          {variante === "accueil" && <Link href="/parcours" className="inline-flex items-center gap-1 text-sm font-bold text-primary">Tous les parcours <ArrowRight size={15} /></Link>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {parcoursAffiches.map((p) => { const u = universParId(p.univers)!; return (
            <Link key={p.id} href={p.etapes[0].href} onClick={() => demarrerParcours(p.id)} className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm hover:border-primary">
              <IconeUnivers nom={u.icone} couleur={u.couleur} taille={18} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-snug group-hover:underline">{p.titre}</span>
                <span className="block text-xs text-muted-foreground">{p.duree} · {p.etapes.map((x) => x.titre.toLowerCase()).slice(0, 2).join(", ")}…</span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-primary" />
            </Link>); })}
        </div>
      </section>

      {FAMILLES.map((f) => {
        const univers = UNIVERS.filter((u) => u.famille === f.id);
        return (
          <section key={f.id} aria-labelledby={`famille-${f.id}`}>
            <h2 id={`famille-${f.id}`} className="text-xl font-bold">{t(f.titre)}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{f.sousTitre}</p>
            <div className={f.id === "coeur" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "grid gap-4 md:grid-cols-2 xl:grid-cols-4"}>
              {univers.map((u) => (
                <article key={u.id} className="flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5" style={{ borderTopColor: u.couleur, borderTopWidth: 3 }}>
                  <Link href={`/univers/${u.id}`} className="group flex items-start gap-3">
                    <IconeUnivers nom={u.icone} couleur={u.couleur} />
                    <span className="min-w-0">
                      <span className="block text-base font-bold leading-snug group-hover:underline">{t(u.titre)}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{u.accroche}</span>
                    </span>
                  </Link>
                  <ul className="mt-3 flex-1 space-y-0.5">
                    {u.essentiels.slice(0, f.id === "coeur" ? 5 : 4).map((h) => { const x = ecranUnivers(h); return x && (
                      <li key={h}><Link href={h} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60"><span className="truncate">{t(x.label)}</span><ArrowRight size={14} className="shrink-0 text-muted-foreground" /></Link></li>); })}
                  </ul>
                  <Link href={`/univers/${u.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-bold" style={{ color: u.couleur }}>
                    Voir les {nombreEcrans(u)} écrans <ArrowRight size={15} />
                  </Link>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
