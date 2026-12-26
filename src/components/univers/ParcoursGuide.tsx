"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Route, X } from "lucide-react";
import { parcoursParId, universParId } from "@/lib/navigation/univers";
import { demarrerParcours, EVENEMENT_PARCOURS, lireParcoursActif } from "./parcours-actif";

/**
 * Barre de guidage : quand un parcours est en cours et que l'écran ouvert en est une étape,
 * elle rappelle où l'on en est, ce qu'il faut faire, et mène à l'étape suivante.
 */
export function ParcoursGuide() {
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const maj = () => setId(lireParcoursActif());
    maj();
    window.addEventListener(EVENEMENT_PARCOURS, maj);
    return () => window.removeEventListener(EVENEMENT_PARCOURS, maj);
  }, []);
  const parcours = id ? parcoursParId(id) : null;
  if (!parcours) return null;
  const index = parcours.etapes.findIndex((x) => pathname === x.href || pathname.startsWith(x.href + "/"));
  if (index < 0) return null;
  const etape = parcours.etapes[index];
  const precedente = parcours.etapes[index - 1];
  const suivante = parcours.etapes[index + 1];
  const couleur = universParId(parcours.univers)?.couleur ?? "#006b42";
  return (
    <div className="print:hidden rounded-2xl border bg-card p-3 shadow-sm sm:p-4" style={{ borderColor: `${couleur}55` }} role="region" aria-label="Parcours guidé">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: couleur }} aria-hidden="true"><Route size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: couleur }}>{parcours.titre} · étape {index + 1} sur {parcours.etapes.length}</p>
          <p className="text-sm font-bold">{etape.titre}</p>
          <p className="text-xs text-muted-foreground">{etape.aide}</p>
        </div>
        <div className="flex items-center gap-2">
          {precedente && <Link href={precedente.href} className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"><ArrowLeft size={14} /> Précédente</Link>}
          {suivante
            ? <Link href={suivante.href} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-white" style={{ background: couleur }}>Étape suivante : {suivante.titre} <ArrowRight size={14} /></Link>
            : <button type="button" onClick={() => demarrerParcours(null)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-white" style={{ background: couleur }}><Check size={14} /> Parcours terminé</button>}
          <button type="button" onClick={() => demarrerParcours(null)} aria-label="Quitter le parcours" className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={16} /></button>
        </div>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {parcours.etapes.map((x, i) => <span key={x.href + i} className="h-1 flex-1 rounded-full" style={{ background: i <= index ? couleur : `${couleur}26` }} />)}
      </div>
    </div>
  );
}
