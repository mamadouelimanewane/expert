import type { HTMLAttributes, ReactNode } from "react";

/** Carte commune : fond blanc, bord fin, coins arrondis, ombre légère. Titre et actions facultatifs. */
export function Carte({ titre, actions, className = "", children, ...p }: HTMLAttributes<HTMLElement> & { titre?: ReactNode; actions?: ReactNode }) {
  return (
    <section {...p} className={`rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:border-slate-700 dark:bg-slate-900 ${className}`}>
      {(titre || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {titre && <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{titre}</h2>}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
