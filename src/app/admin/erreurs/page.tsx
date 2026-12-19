"use client";

import { useEffect, useState } from "react";
import { Bug } from "lucide-react";

type G = { empreinte: string; message: string; chemin: string | null; pile: string | null; n: number; derniere: string; premiere: string };

export default function ErreursPage() {
  const [d, setD] = useState<{ total: number; groupes: G[] } | null>(null);
  const [erreur, setErreur] = useState("");
  const [ouverte, setOuverte] = useState<string | null>(null);
  useEffect(() => { fetch("/api/admin/erreurs").then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setErreur(j.error); }).catch(() => setErreur("Erreur de chargement")); }, []);
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><Bug /> Erreurs de l&apos;application</h1>
        <p className="page-subtitle">Les 7 derniers jours, regroupées. Une erreur nouvelle prévient aussitôt les opérateurs par e-mail ; un récapitulatif part chaque matin.</p>
      </div>
      {erreur && <p className="text-sm text-[#B91C1C]">{erreur}</p>}
      {d && (d.groupes.length === 0 ? <p className="apix-card p-5 text-sm">Aucune erreur sur la période.</p> : (
        <div className="apix-card divide-y divide-border">
          {d.groupes.map((g) => (
            <div key={g.empreinte} className="p-4 text-sm">
              <button onClick={() => setOuverte(ouverte === g.empreinte ? null : g.empreinte)} className="flex w-full items-start justify-between gap-4 text-left">
                <span><b>{g.message}</b><br /><span className="font-mono text-xs text-muted-foreground">{g.chemin || "—"}</span></span>
                <span className="shrink-0 text-right text-xs"><b className="text-base">{g.n}</b> fois<br />dernière : {new Date(g.derniere).toLocaleString("fr-FR")}</span>
              </button>
              {ouverte === g.empreinte && g.pile && <pre className="mt-3 max-h-64 overflow-auto rounded bg-muted p-3 text-[11px]">{g.pile}</pre>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
