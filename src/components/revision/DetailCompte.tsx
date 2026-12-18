"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

type Ecriture = { id: string; date: string; libelle: string; montant: number; sens: "D" | "C"; status: string };

/** Les plus grosses écritures d'un compte sur la période : la variation devient explicable. */
export function DetailCompte({ clientId, compte, periode }: { clientId: string; compte: string; periode: string }) {
  const [d, setD] = useState<{ nombre: number; soldeMouvements: number; ecritures: Ecriture[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/api/comptabilite/ecritures-compte?clientId=${clientId}&compte=${compte}&periode=${periode.slice(0, 4)}`).then(async (r) => { const j = await r.json(); if (r.ok) setD(j); else setErreur(j.error); }).catch(() => setErreur("Erreur"));
  }, [clientId, compte, periode]);
  if (erreur) return <p className="py-2 text-xs text-muted-foreground">{erreur}</p>;
  if (!d) return <Loader2 className="my-2 h-4 w-4 animate-spin" />;
  if (!d.nombre) return <p className="py-2 text-xs text-muted-foreground">Aucune écriture détaillée dans Cabinet 360 pour ce compte (balance importée sans le détail).</p>;
  return (
    <div className="my-2 rounded-lg bg-muted/40 p-2 text-xs">
      <p className="mb-1 flex justify-between text-muted-foreground"><span>{d.nombre} écriture(s) — les 50 plus importantes :</span><a href={`/audit/snip-to-source?clientId=${clientId}&compte=${compte}&periode=${periode.slice(0, 4)}`} className="font-semibold underline">Relier aux pièces →</a></p>
      <table className="w-full">
        <tbody>{d.ecritures.map((e) => <tr key={e.id}><td className="whitespace-nowrap pr-2">{e.date}</td><td className="pr-2">{e.libelle}</td><td className="whitespace-nowrap text-right tabular-nums">{e.sens === "D" ? "" : "−"}{Math.round(e.montant).toLocaleString("fr-FR")}</td><td className="pl-2 text-muted-foreground">{e.status === "PENDING" ? "à valider" : ""}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
