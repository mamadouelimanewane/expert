"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CircleDashed, MinusCircle } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import type { Point } from "@/lib/cac/dossier-inspection";

export default function DossierInspectionPage() {
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [d, setD] = useState<{ cabinet: string; points: Point[]; error?: string } | null>(null);
  useEffect(() => { fetch(`/api/cac/dossier-inspection?annee=${annee}`).then((r) => r.json()).then(setD).catch(() => setD(null)); }, [annee]);
  const aCompleter = d?.points?.filter((p) => p.statut === "A_COMPLETER").length ?? 0;
  return (
    <div className="space-y-4 p-6">
      <EnTetePage surtitre="Audit" titre="Préparer un contrôle qualité de l'Ordre" description="Ce qu'un contrôleur de l'Ordre demande habituellement, rassemblé à partir des données du cabinet, avec ce qui manque. Document de travail : rapprochez-le du questionnaire officiel de l'Ordre de votre pays." />
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label>Année <input type="number" className="w-24 rounded border border-slate-300 px-2 py-1" value={annee} onChange={(e) => setAnnee(Number(e.target.value))} /></label>
        <a className="rounded border border-slate-300 px-3 py-1" href={`/api/cac/dossier-inspection?annee=${annee}&format=csv`}>Exporter (CSV)</a>
      </div>
      {!d ? <LoadingState /> : d.error ? <p className="text-sm text-red-700">{d.error}</p> : (
        <>
          <p className="text-sm">{aCompleter ? `${aCompleter} point(s) à compléter avant le contrôle.` : "Tous les points suivis par Cabinet 360 sont documentés."}</p>
          <ul className="space-y-2">
            {d.points.map((p) => (
              <li key={p.libelle} className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                {p.statut === "OK" ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" /> : p.statut === "SANS_OBJET" ? <MinusCircle className="mt-0.5 h-5 w-5 text-slate-400" /> : <CircleDashed className="mt-0.5 h-5 w-5 text-amber-600" />}
                <div className="flex-1"><p className="text-xs text-slate-500">{p.theme}</p><p className="font-semibold">{p.libelle}</p><p className="text-slate-600 dark:text-slate-300">{p.valeur}</p></div>
                <Link className="text-xs font-semibold text-emerald-700 underline" href={p.lien}>Ouvrir</Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">Hors de Cabinet 360 et à joindre : attestations de formation externes, assurance responsabilité civile professionnelle, inscription au tableau de l&apos;Ordre, manuel de procédures du cabinet.</p>
        </>
      )}
    </div>
  );
}
