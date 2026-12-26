"use client";

import { useEffect, useState } from "react";
import { toast } from "@/lib/toast";

/** Droits des agents : qui peut les lancer. Seul un administrateur modifie ce réglage. */
export function ReglagesAgents() {
  const [etat, setEtat] = useState<{ agentsLancement: string; role: string } | null>(null);
  useEffect(() => { fetch("/api/agents/reglages").then((r) => r.json()).then(setEtat).catch(() => {}); }, []);
  if (!etat) return null;
  const admin = etat.role === "ADMIN";
  const changer = async (v: string) => {
    const r = await fetch("/api/agents/reglages", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agentsLancement: v }) });
    if (!r.ok) { toast.error("Réglage réservé à l'administrateur du cabinet."); return; }
    setEtat({ ...etat, agentsLancement: v }); toast.success("Réglage enregistré.");
  };
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <h2 className="text-lg font-bold">Droits sur les agents</h2>
      <p className="mt-1 text-sm text-muted-foreground">Configurer les agents (missions planifiées, connaissances du cabinet, application d&apos;un paramétrage proposé) est réservé aux administrateurs et aux experts. Choisissez qui peut les lancer.</p>
      <div className="mt-3 flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2"><input type="radio" name="agentsLancement" disabled={!admin} checked={etat.agentsLancement === "TOUS"} onChange={() => changer("TOUS")} /> Tous les collaborateurs</label>
        <label className="flex items-center gap-2"><input type="radio" name="agentsLancement" disabled={!admin} checked={etat.agentsLancement === "EXPERTS"} onChange={() => changer("EXPERTS")} /> Administrateurs et experts seulement</label>
      </div>
      {!admin && <p className="mt-2 text-xs text-muted-foreground">Seul un administrateur peut modifier ce réglage.</p>}
    </section>
  );
}
