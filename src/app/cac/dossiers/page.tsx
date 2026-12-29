"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, Plus } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { appel, champ, dateFr, Pastille, Vide } from "@/components/financement/ui";
import { toast } from "@/lib/toast";
import { useRouter } from "next/navigation";

// Dossiers annuels des mandats de commissariat aux comptes.

type Ligne = { id: string; clientId: string; client: string; exercice: number; statut: string; updatedAt: string; commencees: number; total: number; bloquants: number };
type Reponse = { mandats: { id: string; clientId: string; client: string; premierExercice: number; nbExercices: number }[]; dossiers: Ligne[] };
const STATUT: Record<string, string> = { EN_COURS: "En cours", REVUE: "En revue", TERMINE: "Terminé" };

export default function DossiersCacPage() {
  const router = useRouter();
  const [d, setD] = useState<Reponse | null>(null);
  const [mandatId, setMandatId] = useState("");
  const [exercice, setExercice] = useState(String(new Date().getFullYear()));
  const charger = useCallback(() => { appel<Reponse>("/api/cac/dossiers").then(setD).catch((e) => toast.error(e.message)); }, []);
  useEffect(() => { charger(); }, [charger]);

  const ouvrir = async () => {
    const m = d?.mandats.find((x) => x.id === mandatId);
    if (!m) return;
    try { const r = await appel<{ dossier: { id: string } }>("/api/cac/dossiers", { method: "POST", body: JSON.stringify({ clientId: m.clientId, mandatId: m.id, exercice: Number(exercice) }) }); router.push(`/cac/dossiers/${r.dossier.id}`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Commissariat aux comptes" titre="Dossiers annuels des mandats" description="Un dossier par mandat et par exercice : continuité d'exploitation (ISA 570 révisée), fraude (ISA 240 révisée), risques, estimations, parties liées, procédures analytiques, événements postérieurs, déclarations écrites, lettre de recommandations et revue de qualité. Les points bloquants sont signalés avant la date du rapport." />
      {!d ? <LoadingState label="Chargement…" /> : (
        <>
          <div className="apix-card mb-6 grid gap-3 p-5 md:grid-cols-[2fr_1fr_auto] md:items-end">
            <label className="text-sm font-medium">Mandat<select className={champ} value={mandatId} onChange={(e) => setMandatId(e.target.value)}><option value="">Choisir un mandat actif…</option>{d.mandats.map((m) => <option key={m.id} value={m.id}>{m.client} (exercices {m.premierExercice}–{m.premierExercice + m.nbExercices - 1})</option>)}</select></label>
            <label className="text-sm font-medium">Exercice<input className={champ} inputMode="numeric" value={exercice} onChange={(e) => setExercice(e.target.value)} /></label>
            <button type="button" className="apix-btn inline-flex items-center gap-1" disabled={!mandatId} onClick={ouvrir}><Plus className="h-4 w-4" /> Ouvrir le dossier</button>
            {d.mandats.length === 0 && <p className="text-xs text-muted-foreground md:col-span-3">Aucun mandat actif : enregistrez d&apos;abord vos mandats dans <Link className="underline" href="/cac">Commissariat aux comptes</Link>.</p>}
          </div>
          {d.dossiers.length === 0 ? <Vide>Aucun dossier ouvert.</Vide> : (
            <div className="apix-card overflow-x-auto p-0">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-border text-left text-xs text-muted-foreground"><tr><th className="p-3">Client</th><th className="p-3">Exercice</th><th className="p-3">Avancement</th><th className="p-3">Points bloquants</th><th className="p-3">Statut</th><th className="p-3">Modifié</th></tr></thead>
                <tbody>{d.dossiers.map((x) => (
                  <tr key={x.id} className="border-b border-border/60">
                    <td className="p-3"><Link href={`/cac/dossiers/${x.id}`} className="inline-flex items-center gap-1.5 font-medium hover:underline"><FolderOpen className="h-4 w-4 text-primary" /> {x.client}</Link></td>
                    <td className="p-3">{x.exercice}</td>
                    <td className="p-3 tabular-nums">{x.commencees} / {x.total} sections</td>
                    <td className="p-3">{x.bloquants ? <Pastille ton="rouge">{x.bloquants}</Pastille> : <Pastille ton="vert">Aucun</Pastille>}</td>
                    <td className="p-3">{STATUT[x.statut] ?? x.statut}</td>
                    <td className="p-3 text-xs">{dateFr(x.updatedAt)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
