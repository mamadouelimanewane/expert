"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

// Barre (non imprimée) : langue des libellés des états financiers et affichage bilingue.
export function ChoixLangueEtats() {
  const p = useSearchParams(), router = useRouter(), chemin = usePathname();
  const maj = (k: string, v: string | null) => { const q = new URLSearchParams(p.toString()); if (v) q.set(k, v); else q.delete(k); router.replace(`${chemin}?${q}`); };
  return (
    <div className="no-print mb-3 flex flex-wrap items-center gap-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
      <label className="flex items-center gap-1">Langue des libellés
        <select className="rounded border border-slate-300 bg-white px-1 py-0.5" value={p.get("langue") ?? "fr"} onChange={(e) => maj("langue", e.target.value === "fr" ? null : e.target.value)}>
          <option value="fr">Français</option><option value="en">English</option><option value="pt">Português</option><option value="es">Español</option>
        </select>
      </label>
      <label className="flex items-center gap-1"><input type="checkbox" checked={p.get("bilingue") === "1"} onChange={(e) => maj("bilingue", e.target.checked ? "1" : null)} />Bilingue (français / traduction)</label>
      <span className="text-slate-500">Traductions de travail à faire relire pour une publication officielle.</span>
    </div>
  );
}
