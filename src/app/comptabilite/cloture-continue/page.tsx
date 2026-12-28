"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { toast } from "@/lib/toast";

// Clôture en continu : où en est chaque dossier pour le mois en cours, mis à jour chaque jour.

type Dossier = { clientId: string; client: string; periode: string; avancement: number; aFaire: number; propositions: number; montantPropose: number; ecarts: number; etat: string; prochaineAction: string | null; majLe: string };
type Reponse = { periode: string; synthese: { dossiers: number; prets: number; presque: number; bloques: number; avancementMoyen: number; propositions: number }; dossiers: Dossier[] };

const ETATS: Record<string, [string, string]> = {
  PRET: ["Prêt à clôturer", "bg-emerald-50 text-emerald-800"],
  PRESQUE: ["Presque prêt", "bg-emerald-50 text-emerald-700"],
  EN_COURS: ["En cours", "bg-amber-50 text-amber-800"],
  BLOQUE: ["Bloqué", "bg-rose-50 text-rose-800"],
};
const moisFr = (p: string) => { const [a, m] = p.split("-").map(Number); return new Date(Date.UTC(a, m - 1, 1)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }); };

export default function ClotureContinuePage() {
  const [d, setD] = useState<Reponse | null>(null);
  const [occupe, setOccupe] = useState(false);
  const charger = useCallback(() => { fetch("/api/cloture/continue").then((r) => r.json()).then(setD).catch(() => toast.error("Chargement impossible.")); }, []);
  useEffect(() => { charger(); }, [charger]);

  const recalculer = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/cloture/continue", { method: "POST" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Échec.");
      setD(j);
      toast.success(`${j.traites} dossier(s) recalculé(s).`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage
        surtitre="Clôture"
        titre="Clôture en continu"
        description="Chaque jour, l'agent de clôture repasse sur le mois en cours des dossiers qui ont reçu des écritures. Vous voyez ce qui reste avant de pouvoir clôturer, sans attendre la fin du mois. Les écritures proposées attendent votre validation."
        actions={<button type="button" onClick={recalculer} disabled={occupe} className="apix-btn inline-flex items-center gap-1.5"><RefreshCw className={`h-4 w-4 ${occupe ? "animate-spin" : ""}`} /> {occupe ? "Recalcul…" : "Recalculer maintenant"}</button>}
      />
      {!d ? <LoadingState label="Chargement…" /> : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[["Mois", moisFr(d.periode)], ["Dossiers suivis", d.synthese.dossiers], ["Prêts à clôturer", d.synthese.prets], ["Bloqués", d.synthese.bloques], ["Avancement moyen", `${d.synthese.avancementMoyen} %`]].map(([l, v]) => (
              <div key={String(l)} className="apix-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-xl font-bold capitalize">{v}</p></div>
            ))}
          </div>
          {d.dossiers.length === 0 ? (
            <div className="apix-card p-6 text-sm text-muted-foreground">Aucun passage encore ce mois-ci. Le calcul se fait chaque nuit pour les dossiers qui ont reçu des écritures ; vous pouvez aussi le lancer maintenant.</div>
          ) : (
            <div className="apix-card overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Dossier</th><th className="p-3">État</th><th className="p-3">Avancement</th><th className="p-3 text-right">Contrôles à faire</th><th className="p-3 text-right">Écritures proposées</th><th className="p-3">Prochaine action</th><th className="p-3">Mis à jour</th></tr></thead>
                <tbody>
                  {d.dossiers.map((x) => (
                    <tr key={x.clientId} className="border-b border-border/60 align-top">
                      <td className="p-3 font-medium"><Link className="hover:underline" href={`/comptabilite/agent-cloture?clientId=${x.clientId}&periode=${x.periode}`}>{x.client}</Link></td>
                      <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ETATS[x.etat]?.[1] ?? ""}`}>{ETATS[x.etat]?.[0] ?? x.etat}</span></td>
                      <td className="p-3"><div className="flex items-center gap-2"><div className="h-2 w-24 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${x.avancement}%` }} /></div><span className="tabular-nums">{x.avancement} %</span></div></td>
                      <td className="p-3 text-right tabular-nums">{x.aFaire}</td>
                      <td className="p-3 text-right tabular-nums">{x.propositions}{x.montantPropose ? <span className="block text-xs text-muted-foreground">{x.montantPropose.toLocaleString("fr-FR")} FCFA</span> : null}</td>
                      <td className="max-w-xs p-3 text-xs text-muted-foreground">{x.prochaineAction ?? "—"}</td>
                      <td className="whitespace-nowrap p-3 text-xs text-muted-foreground">{new Date(x.majLe).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
