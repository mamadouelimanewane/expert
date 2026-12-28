"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Position, Ratios } from "@/lib/benchmark/portefeuille";
import { dossierParDefaut, useDossierSynchronise } from "@/lib/dossier-par-defaut";

// ─────────────────────────────────────────────────────────────────────────────
// Benchmark sectoriel du portefeuille : chaque dossier comparé aux autres
// dossiers du cabinet du même secteur (ou au portefeuille entier s'ils sont
// moins de trois), sur ses propres écritures. Les pairs ne sont jamais nommés.
// ─────────────────────────────────────────────────────────────────────────────

type Client = { id: string; companyName?: string | null; firstName?: string | null; lastName?: string | null };
type Reponse = { exercice: string; secteur: string | null; reference: "secteur" | "portefeuille"; pairs: number; ratios: Ratios; positions: Position[] };
const nomClient = (c: Client) => c.companyName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Client";
const APPRECIATIONS: Record<Position["appreciation"], [string, string]> = {
  favorable: ["Parmi les meilleurs", "bg-emerald-100 text-[#065F46]"], dans_la_norme: ["Dans la norme", "bg-sky-100 text-[#075985]"],
  a_surveiller: ["À surveiller", "bg-red-100 text-[#991B1B]"], insuffisant: ["Pas assez de pairs", "bg-muted text-muted-foreground"],
};

export default function BenchmarkSectorielPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  useDossierSynchronise(clientId, setClientId);
  const [exercice, setExercice] = useState(String(new Date().getFullYear()));
  const [d, setD] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((j) => { const l: Client[] = j.clients ?? []; setClients(l); if (l[0]) setClientId(dossierParDefaut(l)); }).catch(() => {});
  }, []);
  const charger = useCallback(() => {
    if (!clientId) return;
    setOccupe(true); setErreur(null);
    fetch(`/api/benchmark?clientId=${clientId}&exercice=${exercice}`).then(async (r) => { const j = await r.json(); if (!r.ok) { setD(null); setErreur(j.error); } else setD(j); }).catch(() => setErreur("Erreur de chargement.")).finally(() => setOccupe(false));
  }, [clientId, exercice]);
  useEffect(() => { charger(); }, [charger]);

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="page-title flex items-center gap-2"><BarChart3 className="h-6 w-6" /> Benchmark sectoriel</h1>
        <p className="page-subtitle">Chaque dossier face aux autres dossiers du cabinet du même secteur, à partir de leurs écritures. Un argument concret pour le rendez-vous de gestion.</p>
      </div>
      <div className="apix-card flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm">Dossier<br /><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="mt-1 min-w-[240px] rounded-lg border bg-background px-3 py-2">{clients.map((c) => <option key={c.id} value={c.id}>{nomClient(c)}</option>)}</select></label>
        <label className="text-sm">Exercice<br /><input value={exercice} onChange={(e) => setExercice(e.target.value.replace(/\D/g, "").slice(0, 4))} className="mt-1 w-24 rounded-lg border bg-background px-3 py-2" /></label>
        {occupe && <Loader2 className="mb-2 h-5 w-5 animate-spin" />}
      </div>
      {erreur && <p className="text-sm text-muted-foreground">{erreur}</p>}
      {d && (
        <div className="apix-card p-5">
          <p className="text-sm text-muted-foreground">
            Chiffre d&apos;affaires {d.exercice} : <b className="text-foreground">{d.ratios.chiffreAffaires.toLocaleString("fr-FR")} FCFA</b> — comparé à {d.pairs} dossier(s) {d.reference === "secteur" ? `du secteur « ${d.secteur} »` : "du portefeuille (moins de 3 dossiers dans le secteur)"}.
          </p>
          <div className="mt-4 space-y-5">
            {d.positions.map((p) => {
              const [lib, cls] = APPRECIATIONS[p.appreciation];
              const min = Math.min(p.q1, p.valeur ?? p.q1) - 5, max = Math.max(p.q3, p.valeur ?? p.q3) + 5;
              const x = (v: number) => `${((v - min) / (max - min || 1)) * 100}%`;
              return (
                <div key={p.cle}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{p.libelle}</span>
                    <span className="flex items-center gap-2"><b>{p.valeur ?? "—"} %</b><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", cls)}>{lib}</span></span>
                  </div>
                  {p.appreciation !== "insuffisant" && (
                    <>
                      <div className="relative mt-2 h-3 rounded-full bg-muted">
                        <div className="absolute h-3 rounded-full bg-sky-200" style={{ left: x(p.q1), width: `calc(${x(p.q3)} - ${x(p.q1)})` }} />
                        <div className="absolute h-3 w-0.5 bg-sky-700" style={{ left: x(p.mediane) }} />
                        {p.valeur !== null && <div className="absolute -top-1 h-5 w-1.5 rounded bg-foreground" style={{ left: x(p.valeur) }} />}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">Quart inférieur {p.q1} % · médiane {p.mediane} % · quart supérieur {p.q3} % ({p.n} pairs)</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-5 text-xs text-muted-foreground">Ratios approchés à partir des écritures saisies dans Cabinet 360 ; ils s&apos;affinent à mesure que les dossiers sont tenus. Les dossiers de comparaison ne sont jamais nommés.</p>
        </div>
      )}
    </div>
  );
}
