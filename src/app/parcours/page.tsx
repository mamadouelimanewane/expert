import { PARCOURS, UNIVERS } from "@/lib/navigation/univers";
import { ParcoursCarte } from "@/components/univers/ParcoursCarte";
import { IconeUnivers } from "@/components/univers/IconeUnivers";

export const metadata = { title: "Parcours guidés | Cabinet 360" };

export default function ParcoursPage() {
  const univers = UNIVERS.filter((u) => PARCOURS.some((p) => p.univers === u.id));
  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">Parcours guidés</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Je veux…</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">Choisissez ce que vous voulez faire : chaque étape ouvre le bon écran, et une barre en haut de page vous indique l&apos;étape suivante jusqu&apos;à la fin.</p>
      </header>
      {univers.map((u) => (
        <section key={u.id} aria-labelledby={`p-${u.id}`}>
          <h2 id={`p-${u.id}`} className="mb-3 flex items-center gap-3 text-lg font-bold"><IconeUnivers nom={u.icone} couleur={u.couleur} taille={16} /> {u.titre}</h2>
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {PARCOURS.filter((p) => p.univers === u.id).map((p) => <ParcoursCarte key={p.id} parcours={p} couleur={u.couleur} />)}
          </div>
        </section>
      ))}
    </div>
  );
}
