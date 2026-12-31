"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, OctagonAlert, Sparkles } from "lucide-react";
import type { Signal } from "@/lib/cloture/signaux";

/** Panneau « détecté dans le dossier » : ce qui bloque la clôture, qui doit agir, où le traiter. */
export function AssistantCloture({ clientId, periode }: { clientId: string; periode: string }) {
  const [r, setR] = useState<{ signaux: Signal[]; comptes: number } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    if (!clientId || !periode) return;
    let actif = true;
    fetch(`/api/comptabilite/assistant-cloture?clientId=${clientId}&periode=${periode}`)
      .then(async (x) => { const j = await x.json(); if (!actif) return; if (x.ok) { setR(j); setErreur(null); } else setErreur(j.error ?? "Analyse impossible."); })
      .catch(() => actif && setErreur("Analyse impossible."));
    return () => { actif = false; };
  }, [clientId, periode]);
  if (!clientId) return null;
  const bloquants = r?.signaux.filter((s) => s.gravite === "BLOQUANT").length ?? 0;
  return (
    <section className="apix-card space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4 text-emerald-400" />Détecté automatiquement dans le dossier</h2>
      {erreur && <p className="text-xs text-rose-300">{erreur}</p>}
      {!r && !erreur && <p className="text-xs text-slate-400">Analyse en cours…</p>}
      {r && r.comptes === 0 && <p className="text-xs text-slate-400">Aucune écriture ni balance pour cette période.</p>}
      {r && r.comptes > 0 && r.signaux.length === 0 && <p className="flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" />Aucun point bloquant détecté : il reste vos contrôles avec preuve ci-dessous.</p>}
      {r && r.signaux.length > 0 && <>
        <p className="text-xs text-slate-400">{bloquants} point(s) bloquant(s), {r.signaux.length - bloquants} à vérifier. Repérage automatique : l&apos;expert décide.</p>
        <ul className="space-y-2">
          {r.signaux.map((s) => (
            <li key={s.code} className="flex flex-wrap items-start gap-2 rounded-lg border border-white/10 p-2 text-sm">
              {s.gravite === "BLOQUANT" ? <OctagonAlert className="mt-0.5 h-4 w-4 text-rose-400" /> : <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-400" />}
              <div className="min-w-60 flex-1"><p className="font-semibold">{s.titre} <span className="text-xs font-normal text-slate-400">· à faire par {s.qui === "CLIENT" ? "le client" : "le cabinet"}</span></p><p className="text-xs text-slate-300">{s.detail}</p></div>
              <Link href={`${s.lien}?clientId=${clientId}`} className="text-xs font-bold text-emerald-300 underline">Traiter</Link>
            </li>
          ))}
        </ul>
      </>}
    </section>
  );
}
