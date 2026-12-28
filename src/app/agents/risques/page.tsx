"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Risques } from "@/lib/agents/serveur-agents";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Agent risques d'audit : à partir du score de 100 % des écritures, des ratios
// et de l'état du dossier, il suggère les risques d'anomalies significatives
// par assertion et les procédures en réponse. L'auditeur reste seul juge.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Reponse = Risques & { exercice: string; client: string; ecrituresAnalysees: number };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const NIVEAUX = { ELEVE: ["Élevé", "bg-red-100 text-[#991B1B]"], MOYEN: ["Moyen", "bg-amber-100 text-[#92400E]"], FAIBLE: ["Faible", "bg-emerald-100 text-[#065F46]"] } as const;

export default function RisquesPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(String(new Date().getFullYear() - 1));
  const [res, setRes] = useState<Reponse | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => { const l: Client[] = d.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);

  const lancer = async () => {
    setOccupe(true);
    try {
      const r = await fetch("/api/agents/risques", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, exercice }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Échec.");
      setRes(d);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } finally { setOccupe(false); }
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><ShieldAlert className="h-6 w-6" /> Agent risques d&apos;audit</h1>
        <p className="page-subtitle">Risques d&apos;anomalies significatives par assertion, chacun fondé sur un indice chiffré du dossier, avec les procédures en réponse. Une base de travail pour la planification, que l&apos;associé valide.</p>
      </div>
      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br /><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[220px] rounded-lg border bg-background px-3 py-2">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
        <label className="text-sm">Exercice audité<br /><input value={exercice} onChange={(e) => setExercice(e.target.value)} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
        <button onClick={lancer} disabled={!clientId || occupe} className="apix-btn-primary flex items-center gap-2">{occupe && <Loader2 className="h-4 w-4 animate-spin" />}Analyser les risques</button>
        {occupe && <span className="text-xs text-muted-foreground">L&apos;agent note les écritures puis rédige ; comptez une minute.</span>}
      </div>
      {res && (
        <>
          <div className="apix-card p-5">
            <p className="text-xs text-muted-foreground">{res.client} — exercice {res.exercice} — {res.ecrituresAnalysees} écriture(s) analysée(s)</p>
            <p className="mt-2 whitespace-pre-line text-sm">{res.synthese}</p>
            {res.risqueFraude && <p className="mt-3 rounded-lg bg-muted/50 p-3 text-sm"><b>Risque de fraude : </b>{res.risqueFraude}</p>}
          </div>
          <div className="space-y-3">
            {res.risques.map((r, i) => {
              const [lib, cls] = NIVEAUX[r.niveau];
              return (
                <div key={i} className="apix-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><p className="text-xs font-semibold uppercase text-muted-foreground">{r.cycle}</p><p className="font-semibold">{r.risque}</p></div>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span>
                  </div>
                  {r.assertions.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Assertions : {r.assertions.join(", ")}</p>}
                  <p className="mt-2 text-sm"><b>Indices : </b>{r.indices}</p>
                  {r.procedures.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm">{r.procedures.map((p) => <li key={p}>{p}</li>)}</ul>}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
