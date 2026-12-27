"use client";

import { useEffect, useState } from "react";

export type DonneesDossier = {
  dossier: { id: string; nom: string; ninea: string | null; rccm: string | null; pays: string; adresse: string | null };
  exercice: number;
  agregats: { capital: number; reserveLegale: number; reportANouveau: number; resultatNet: number; chiffreAffaires: number; resultatExploitation: number; comptes: number };
};

/** Choix d'un dossier et d'un exercice pour pré-remplir un simulateur avec sa balance (écritures validées). */
export function RepriseDossier({ surReprise, aide }: { surReprise: (d: DonneesDossier) => void; aide: string }) {
  const [dossiers, setDossiers] = useState<{ id: string; nom: string }[]>([]);
  const [id, setId] = useState("");
  const [exercice, setExercice] = useState(new Date().getFullYear() - 1);
  const [etat, setEtat] = useState("");
  useEffect(() => {
    fetch("/api/clients?limit=500&isActive=true").then((r) => r.json()).then((d) => setDossiers((d.clients ?? []).map((c: { id: string; companyName?: string; firstName?: string; lastName?: string }) => ({ id: c.id, nom: c.companyName || `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() })))).catch(() => undefined);
  }, []);
  const reprendre = async () => {
    setEtat("Lecture de la balance…");
    const r = await fetch(`/api/compta/agregats?clientId=${id}&exercice=${exercice}`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setEtat(d.error ?? "Reprise impossible."); return; }
    surReprise(d as DonneesDossier);
    setEtat((d as DonneesDossier).agregats.comptes ? `Repris de la balance ${exercice} (${(d as DonneesDossier).agregats.comptes} comptes, écritures validées). Vérifiez et complétez avant de calculer.` : `Aucune écriture validée en ${exercice} pour ce dossier : seule l'identité a été reprise.`);
  };
  return (
    <div className="space-y-2 rounded-xl border border-border p-3 text-xs">
      <p className="font-semibold">Reprendre les données d&apos;un dossier</p>
      <div className="flex flex-wrap items-center gap-2">
        <select className="min-w-48 flex-1 rounded-lg border border-border bg-background px-2 py-1.5" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Dossier…</option>
          {dossiers.map((d) => <option key={d.id} value={d.id}>{d.nom}</option>)}
        </select>
        <label className="flex items-center gap-1">Exercice <input type="number" className="w-20 rounded-lg border border-border bg-background px-2 py-1.5" value={exercice} onChange={(e) => setExercice(Number(e.target.value))} /></label>
        <button type="button" disabled={!id} onClick={() => void reprendre()} className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white disabled:opacity-50">Reprendre</button>
      </div>
      <p className="text-muted-foreground">{etat || aide}</p>
    </div>
  );
}
