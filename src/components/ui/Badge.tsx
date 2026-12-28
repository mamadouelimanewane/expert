import type { ReactNode } from "react";

export type Ton = "neutre" | "succes" | "alerte" | "erreur" | "info";
const TONS: Record<Ton, string> = {
  neutre: "bg-slate-100 text-slate-700 ring-slate-200",
  succes: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  alerte: "bg-amber-50 text-amber-900 ring-amber-200",
  erreur: "bg-red-50 text-red-800 ring-red-200",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
};

/** Pastille de statut commune : cinq tons seulement, pour que les couleurs gardent le même sens partout. */
export function Badge({ ton = "neutre", children }: { ton?: Ton; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONS[ton]}`}>{children}</span>;
}
