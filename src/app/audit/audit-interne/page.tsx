"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { EnTetePage } from "@/components/ui/EnTetePage";
import { LoadingState } from "@/components/ui/LoadingState";
import { champ, Pastille, SelecteurClient } from "@/components/financement/ui";
import { useCollection } from "@/components/travail/collection";
import { PlanActions } from "@/components/conseil/PlanActions";
import { entiteVide, planPluriannuel, UNIVERS_TYPE, type EntiteAudit } from "@/lib/audit/audit-interne";

type Plan = { debut: number; univers: EntiteAudit[] | null };
const TON = { ELEVE: "rouge", MOYEN: "ambre", FAIBLE: "vert" } as const;

export default function AuditInternePage() {
  const [clientId, setClientId] = useState("");
  const { d, creer, maj } = useCollection<Plan>("/api/audit/audit-interne", { clientId });
  const [univers, setUnivers] = useState<EntiteAudit[]>([]);
  const [debut, setDebut] = useState(new Date().getUTCFullYear());
  const plan = d?.elements[0];
  useEffect(() => { if (!clientId && d?.clients[0]) setClientId(d.clients[0].id); }, [d, clientId]);
  useEffect(() => { setUnivers(plan?.univers?.length ? plan.univers : UNIVERS_TYPE.map((p) => ({ ...entiteVide(), processus: p }))); if (plan) setDebut(plan.debut); }, [plan]);
  const calcul = planPluriannuel(univers.filter((e) => e.processus.trim()), debut);
  const enregistrer = () => (plan ? maj(plan.id, { debut, univers }, "Plan enregistré.") : creer({ clientId, debut, univers }));
  const majE = (i: number, x: Partial<EntiteAudit>) => setUnivers(univers.map((e, j) => (j === i ? { ...e, ...x } : e)));

  if (!d) return <div className="mx-auto max-w-6xl p-6"><LoadingState label="Chargement…" /></div>;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <EnTetePage surtitre="Audit" titre="Audit interne externalisé" description="Univers d'audit noté par impact et probabilité, plan pluriannuel fondé sur les risques (risque élevé chaque année, moyen tous les deux ans, faible tous les trois ans), puis suivi des recommandations émises jusqu'à leur mise en œuvre." />
      <div className="apix-card mb-4 grid gap-3 p-4 md:grid-cols-[3fr_1fr]"><SelecteurClient clients={d.clients} valeur={clientId} onChange={setClientId} /><label className="block text-sm font-medium">Première année du plan<input type="number" className={champ} value={debut} onChange={(e) => setDebut(Number(e.target.value))} /></label></div>
      {clientId && (
        <div className="space-y-6">
          <div className="apix-card overflow-x-auto p-4">
            <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-1">Processus ou entité</th><th className="p-1">Impact (1-5)</th><th className="p-1">Probabilité (1-5)</th><th className="p-1">Dernier audit</th><th className="p-1">Score</th><th className="p-1">Années prévues</th><th /></tr></thead>
              <tbody>{univers.map((e, i) => { const c = calcul.entites.find((x) => x.id === e.id); return (
                <tr key={e.id}><td className="p-1"><input className="w-full rounded border border-border bg-background px-2 py-1" value={e.processus} onChange={(x) => majE(i, { processus: x.target.value })} /></td>
                  <td className="p-1"><input type="number" min={1} max={5} className="w-16 rounded border border-border bg-background px-2 py-1" value={e.impact} onChange={(x) => majE(i, { impact: Number(x.target.value) })} /></td>
                  <td className="p-1"><input type="number" min={1} max={5} className="w-16 rounded border border-border bg-background px-2 py-1" value={e.probabilite} onChange={(x) => majE(i, { probabilite: Number(x.target.value) })} /></td>
                  <td className="p-1"><input type="number" className="w-20 rounded border border-border bg-background px-2 py-1" value={e.dernierAudit ?? ""} onChange={(x) => majE(i, { dernierAudit: Number(x.target.value) || null })} /></td>
                  <td className="p-1">{c && <Pastille ton={TON[c.niveau]}>{c.score}</Pastille>}</td><td className="p-1 text-xs">{c?.annees.join(", ") || "—"}</td>
                  <td><button onClick={() => setUnivers(univers.filter((_, j) => j !== i))} aria-label="Retirer"><Trash2 className="h-4 w-4 text-muted-foreground" /></button></td></tr>); })}</tbody>
            </table>
            <div className="mt-3 flex gap-2"><button onClick={() => setUnivers([...univers, entiteVide()])} className="apix-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm"><Plus className="h-4 w-4" />Ajouter</button><button onClick={enregistrer} className="apix-btn rounded-lg px-4 py-1.5 text-sm">Enregistrer le plan</button></div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">{calcul.parAnnee.map((a) => <div key={a.annee} className="apix-card p-4"><p className="mb-2 font-semibold">{a.annee}</p><ul className="space-y-1 text-sm">{a.missions.length ? a.missions.map((m) => <li key={m}>• {m}</li>) : <li className="text-muted-foreground">Aucune mission</li>}</ul></div>)}</div>
          <PlanActions clientId={clientId} sources={["AUDIT_INTERNE"]} sourceCreation="AUDIT_INTERNE" titre="Recommandations de l'audit interne" />
        </div>
      )}
    </div>
  );
}
