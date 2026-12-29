"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Tuile, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

type MissionL = { id: string; titre: string; client: string; echeance: string | null; reste: number };
type Ligne = { id: string; nom: string; capacite: number; charge: number; taux: number; joursConge: number; missions: MissionL[] };
type Reponse = { semaines: number; heuresHebdo: number; sansEstimation: number; lignes: Ligne[]; sansResponsable: MissionL[]; enRetard: number; propositions: { missionId: string; titre: string; de: string; vers: string; heures: number }[] };

export default function ChargePage() {
  const [semaines, setSemaines] = useState(4);
  const [heures, setHeures] = useState(40);
  const [d, setD] = useState<Reponse | null>(null);
  useEffect(() => { setD(null); appel<Reponse>(`/api/secretariat/charge?semaines=${semaines}&heures=${heures}`).then(setD).catch((e) => toast.error(e.message)); }, [semaines, heures]);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Pilotage" titre="Tableau de charge" description="Heures restant à faire sur les missions à échéance dans la période (estimation moins temps saisis), rapportées à la capacité de chacun, congés validés déduits. Les réaffectations proposées soulagent les plus chargés ; la décision reste à l'expert." />
      <div className="mb-6 flex flex-wrap gap-3">
        <label className="text-sm font-medium">Période<select className={champ} value={semaines} onChange={(e) => setSemaines(Number(e.target.value))}>{[2, 4, 6, 8, 12].map((s) => <option key={s} value={s}>{s} semaines</option>)}</select></label>
        <label className="text-sm font-medium">Heures par semaine<input type="number" className={champ} value={heures} onChange={(e) => setHeures(Number(e.target.value) || 40)} /></label>
      </div>
      {!d ? <LoadingState label="Calcul de la charge…" /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tuile libelle="Collaborateurs" valeur={d.lignes.length} />
            <Tuile libelle="En surcharge" valeur={d.lignes.filter((l) => l.taux > 100).length} />
            <Tuile libelle="Missions sans responsable" valeur={d.sansResponsable.length} />
            <Tuile libelle="Missions sans estimation" valeur={d.sansEstimation} aide="Non comptées : renseignez les heures prévues" />
          </div>
          {d.propositions.length > 0 && (
            <div className="apix-card mb-6 p-4">
              <p className="mb-2 font-semibold">Réaffectations proposées</p>
              <ul className="space-y-1 text-sm">{d.propositions.map((p) => <li key={p.missionId} className="flex flex-wrap items-center gap-2">{p.titre} : {p.de} <ArrowRight className="h-3 w-3" /> {p.vers} <span className="text-muted-foreground">({p.heures} h)</span></li>)}</ul>
              <p className="mt-2 text-xs text-muted-foreground">À appliquer depuis la fiche de la mission.</p>
            </div>
          )}
          {d.lignes.length === 0 ? <Vide>Aucun collaborateur.</Vide> : (
            <div className="space-y-3">
              {d.lignes.sort((a, b) => b.taux - a.taux).map((l) => (
                <details key={l.id} className="apix-card p-4">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-3">
                    <span className="min-w-40 font-medium">{l.nom}</span>
                    <span className="h-2 flex-1 rounded bg-muted"><span className={`block h-2 rounded ${l.taux > 100 ? "bg-rose-500" : l.taux > 80 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, l.taux)}%` }} /></span>
                    <Pastille ton={l.taux > 100 ? "rouge" : l.taux > 80 ? "ambre" : "vert"}>{l.charge} h / {l.capacite} h</Pastille>
                    {l.joursConge > 0 && <span className="text-xs text-muted-foreground">{l.joursConge} j de congé</span>}
                  </summary>
                  <ul className="mt-3 space-y-1 text-sm">{l.missions.length === 0 ? <li className="text-muted-foreground">Aucune mission à échéance.</li> : l.missions.map((m) => <li key={m.id} className="flex justify-between gap-2"><span>{m.titre} — {m.client}</span><span className="text-muted-foreground">{m.reste} h · {dateFr(m.echeance)}</span></li>)}</ul>
                </details>
              ))}
            </div>
          )}
          {d.sansResponsable.length > 0 && <div className="apix-card mt-6 p-4"><p className="mb-2 font-semibold">Sans responsable</p><ul className="space-y-1 text-sm">{d.sansResponsable.map((m) => <li key={m.id}>{m.titre} — {m.client} · {m.reste} h · {dateFr(m.echeance)}</li>)}</ul></div>}
        </>
      )}
    </div>
  );
}
