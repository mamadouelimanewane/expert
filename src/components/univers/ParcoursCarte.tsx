"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Parcours } from "@/lib/navigation/univers";
import { demarrerParcours } from "./parcours-actif";

/** Un parcours « Je veux… » : ses étapes numérotées, chacune ouvre l'écran et active la barre de guidage. */
export function ParcoursCarte({ parcours, couleur = "#006b42" }: { parcours: Parcours; couleur?: string }) {
  return (
    <article id={parcours.id} className="flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold leading-snug">{parcours.titre}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{parcours.pour}</p>
        </div>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `${couleur}1a`, color: couleur }}>{parcours.duree}</span>
      </div>
      <ol className="mt-4 space-y-1.5">
        {parcours.etapes.map((etape, i) => (
          <li key={etape.href + i}>
            <Link href={etape.href} onClick={() => demarrerParcours(parcours.id)} className="group flex items-start gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/60">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: couleur }}>{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold group-hover:underline">{etape.titre}</span>
                <span className="block text-xs text-muted-foreground">{etape.aide}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <Link href={parcours.etapes[0].href} onClick={() => demarrerParcours(parcours.id)} className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white" style={{ background: couleur }}>
        Commencer <ArrowRight size={16} />
      </Link>
    </article>
  );
}
