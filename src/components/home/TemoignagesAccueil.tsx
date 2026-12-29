import { Quote } from "lucide-react";
import { TEMOIGNAGES } from "@/content/temoignages";

/** Témoignages de cabinets utilisateurs : la section n'apparaît que lorsqu'il y en a de vrais (src/content/temoignages.ts). */
export function TemoignagesAccueil() {
  if (!TEMOIGNAGES.length) return null;
  return (
    <section className="bg-[#FFFFFF]" aria-labelledby="temoignages-titre">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-wide text-[#0b5e3c]">Ils utilisent Cabinet 360</p>
        <h2 id="temoignages-titre" className="mt-2 text-3xl font-extrabold tracking-tight text-[#0f1e17] sm:text-4xl">La parole aux cabinets</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TEMOIGNAGES.map((t) => (
            <li key={`${t.nom}-${t.cabinet}`} className="flex flex-col rounded-2xl border border-[#e3e8e5] p-6">
              <Quote className="h-6 w-6 text-[#0b5e3c]" aria-hidden />
              <blockquote className="mt-3 flex-1 text-base leading-7 text-[#1f3329]">« {t.citation} »</blockquote>
              <p className="mt-4 text-sm font-bold text-[#0f1e17]">{t.nom}</p>
              <p className="text-xs text-[#506359]">{t.fonction}, {t.cabinet}{t.ville ? ` — ${t.ville}` : ""}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
