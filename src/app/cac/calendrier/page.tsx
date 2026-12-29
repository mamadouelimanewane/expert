"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, dateFr, Pastille, Sources, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

// Calendrier légal des mandats : états financiers au commissaire, rapports, assemblée d'approbation.

type Reponse = { sources: { libelle: string; url: string }[]; aujourdHui: string; echeances: { cle: string; libelle: string; date: string; clientId: string; client: string; exercice: number }[] };

export default function CalendrierCacPage() {
  const [d, setD] = useState<Reponse | null>(null);
  useEffect(() => { appel<Reponse>("/api/cac/calendrier").then(setD).catch((e) => toast.error(e.message)); }, []);
  const jours = (x: string) => Math.round((Date.parse(`${x}T00:00:00Z`) - Date.parse(`${d!.aujourdHui}T00:00:00Z`)) / 86_400_000);
  return (
    <div className="mx-auto max-w-5xl p-6">
      <EnTetePage surtitre="Commissariat aux comptes" titre="Calendrier légal des mandats" description="Pour chaque mandat actif : réception des états financiers et du rapport de gestion au plus tard 45 jours avant l'assemblée ordinaire, rapports du commissaire à la disposition des associés 15 jours avant, assemblée dans les six mois de la clôture. Dates calculées au plus tard ; l'assemblée réelle peut être plus tôt." />
      {!d ? <LoadingState label="Chargement…" /> : d.echeances.length === 0 ? <Vide>Aucune échéance dans les sept prochains mois. Les échéances se calculent à partir des mandats enregistrés dans <Link className="underline" href="/cac">Commissariat aux comptes</Link>.</Vide> : (
        <div className="apix-card overflow-x-auto p-0">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Date</th><th className="p-3">Mandat</th><th className="p-3">Échéance</th></tr></thead>
            <tbody>{d.echeances.map((e, i) => { const j = jours(e.date); return (
              <tr key={i} className="border-b border-border/60 align-top">
                <td className="whitespace-nowrap p-3"><span className="flex items-center gap-1.5 font-medium tabular-nums"><CalendarClock className="h-4 w-4 text-primary" /> {dateFr(e.date)}</span><span className="mt-1 block">{j < 0 ? <Pastille ton="gris">Passée</Pastille> : j <= 15 ? <Pastille ton="rouge">Dans {j} j</Pastille> : j <= 45 ? <Pastille ton="ambre">Dans {j} j</Pastille> : <span className="text-xs text-muted-foreground">Dans {j} j</span>}</span></td>
                <td className="p-3"><Link className="font-medium hover:underline" href={`/clients/${e.clientId}`}>{e.client}</Link><span className="block text-xs text-muted-foreground">Exercice {e.exercice}</span></td>
                <td className="p-3">{e.libelle}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
      )}
      <Sources sources={d?.sources ?? []} />
    </div>
  );
}
