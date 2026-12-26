import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight } from "lucide-react";
import { PARCOURS, UNIVERS, ecranUnivers, nombreEcrans, universParId } from "@/lib/navigation/univers";
import { IconeUnivers } from "@/components/univers/IconeUnivers";
import { ParcoursCarte } from "@/components/univers/ParcoursCarte";

export function generateStaticParams() {
  return UNIVERS.map((u) => ({ id: u.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `${universParId(id)?.titre ?? "Univers"} | Cabinet 360` };
}

export default async function UniversDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = universParId(id);
  if (!u) notFound();
  const parcours = PARCOURS.filter((p) => p.univers === u.id);
  return (
    <div className="space-y-8">
      <nav aria-label="Univers" className="-mx-1 flex gap-1.5 overflow-x-auto pb-1">
        <Link href="/univers" className="shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary">Tous les univers</Link>
        {UNIVERS.map((x) => (
          <Link key={x.id} href={`/univers/${x.id}`} aria-current={x.id === u.id ? "page" : undefined}
            className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold" style={x.id === u.id ? { background: x.couleur, borderColor: x.couleur, color: "white" } : undefined}>
            {x.titre}
          </Link>
        ))}
      </nav>

      <header className="flex flex-wrap items-start gap-4">
        <IconeUnivers nom={u.icone} couleur={u.couleur} taille={28} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground"><Link href="/univers" className="hover:underline">Univers</Link><ChevronRight size={12} />{u.titre}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">{u.titre}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">{u.accroche}</p>
          <p className="mt-2 text-xs font-semibold" style={{ color: u.couleur }}>{nombreEcrans(u)} écrans · {u.groupes.length} groupes{parcours.length ? ` · ${parcours.length} parcours guidé${parcours.length > 1 ? "s" : ""}` : ""}</p>
        </div>
      </header>

      <section aria-labelledby="essentiels">
        <h2 id="essentiels" className="mb-3 text-lg font-bold">Les essentiels</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {u.essentiels.map((h) => { const x = ecranUnivers(h); return x && (
            <Link key={h} href={h} className="group flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm hover:border-primary">
              <span className="font-bold leading-snug group-hover:underline">{x.label}</span>
              {x.desc && <span className="mt-1 flex-1 text-xs text-muted-foreground">{x.desc}</span>}
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold" style={{ color: u.couleur }}>Ouvrir <ArrowRight size={13} /></span>
            </Link>); })}
        </div>
      </section>

      {parcours.length > 0 && (
        <section aria-labelledby="parcours">
          <h2 id="parcours" className="mb-3 text-lg font-bold">Parcours guidés</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {parcours.map((p) => <ParcoursCarte key={p.id} parcours={p} couleur={u.couleur} />)}
          </div>
        </section>
      )}

      <section aria-labelledby="tous">
        <h2 id="tous" className="mb-3 text-lg font-bold">Tous les écrans de l&apos;univers</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {u.groupes.map((g) => (
            <div key={g.titre} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <h3 className="mb-2 text-sm font-bold" style={{ color: u.couleur }}>{g.titre}</h3>
              <ul className="space-y-0.5">
                {g.ecrans.map((x) => (
                  <li key={x.href}>
                    <Link href={x.href} className="block rounded-lg px-2 py-1.5 hover:bg-muted/60">
                      <span className="block text-sm font-medium">{x.label}</span>
                      {x.desc && <span className="block text-xs text-muted-foreground">{x.desc}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
