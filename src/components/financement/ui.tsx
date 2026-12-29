"use client";

import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

// Petits éléments communs aux écrans de financement et de fiscalité.

export const champ = "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
export const fcfa = (n: number | null | undefined) => `${Math.round(n ?? 0).toLocaleString("fr-FR")} FCFA`;
export const dateFr = (d: string | Date | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—");

export type ClientCourt = { id: string; nom: string; pays: string };

export function SelecteurClient({ clients, valeur, onChange, libelle = "Dossier client", vide = "Choisir un dossier…" }: { clients: ClientCourt[]; valeur: string; onChange: (id: string) => void; libelle?: string; vide?: string }) {
  return (
    <label className="block text-sm font-medium">
      {libelle}
      <select className={champ} value={valeur} onChange={(e) => onChange(e.target.value)}>
        <option value="">{vide}</option>
        {clients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.pays ? ` (${c.pays})` : ""}</option>)}
      </select>
    </label>
  );
}

const TONS = {
  vert: "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
  ambre: "bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
  rouge: "bg-rose-50 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200",
  gris: "bg-muted text-muted-foreground",
  bleu: "bg-sky-50 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200",
} as const;
export type Ton = keyof typeof TONS;

export function Pastille({ ton = "gris", children }: { ton?: Ton; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${TONS[ton]}`}>{children}</span>;
}

export function Sources({ sources, titre = "Sources" }: { sources: { libelle: string; url: string }[]; titre?: string }) {
  if (!sources.length) return null;
  return (
    <div className="mt-6 rounded-lg bg-muted/50 p-4 text-xs text-muted-foreground">
      <p className="mb-2 font-semibold">{titre}</p>
      <ul className="space-y-1">
        {sources.map((s) => <li key={s.url}><a className="inline-flex items-center gap-1 hover:underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.libelle} <ExternalLink className="h-3 w-3" /></a></li>)}
      </ul>
    </div>
  );
}

export function Tuile({ libelle, valeur, aide }: { libelle: string; valeur: ReactNode; aide?: string }) {
  return (
    <div className="apix-card p-4">
      <p className="text-xs text-muted-foreground">{libelle}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{valeur}</p>
      {aide && <p className="mt-1 text-xs text-muted-foreground">{aide}</p>}
    </div>
  );
}

export function Vide({ children }: { children: ReactNode }) {
  return <div className="apix-card p-6 text-sm text-muted-foreground">{children}</div>;
}

/** Appel JSON avec message d'erreur lisible. */
export async function appel<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || `Erreur ${r.status}`);
  return j as T;
}
