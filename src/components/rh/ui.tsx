"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const champ = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";
export const bouton = "rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
export const boutonSec = "rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold disabled:opacity-50";
export const fcfa = (n: number | null | undefined) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
export const dateFr = (d: string | Date | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "—");
export const isoJour = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export async function appel<T = Record<string, unknown>>(url: string, methode = "GET", corps?: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
  const r = await fetch(url, { method: methode, headers: corps ? { "Content-Type": "application/json" } : undefined, body: corps ? JSON.stringify(corps) : undefined });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok, data };
}

const ONGLETS = [
  ["/rh/tableau-de-bord", "Tableau de bord"], ["/rh", "Personnel"], ["/rh/conges", "Congés"], ["/rh/formations", "Formations"], ["/rh/evaluations", "Entretiens"], ["/rh/competences", "Compétences"],
  ["/rh/remuneration", "Rémunérations"], ["/rh/couts", "Coûts horaires"], ["/rh/paie", "Paie du cabinet"], ["/rh/parametres", "Paramètres"],
] as const;
const ONGLETS_COLLABORATEUR = new Set(["/rh", "/rh/conges", "/rh/formations", "/rh/evaluations"]);

export function EnteteRH({ titre, sousTitre, direction = true }: { titre: string; sousTitre: string; direction?: boolean }) {
  const chemin = usePathname();
  const onglets = direction ? ONGLETS : ONGLETS.filter(([h]) => ONGLETS_COLLABORATEUR.has(h));
  return (
    <header className="space-y-3">
      <div>
        <h1 className="page-title">{titre}</h1>
        <p className="page-subtitle">{sousTitre}</p>
      </div>
      <nav className="flex flex-wrap gap-1 border-b border-border">
        {onglets.map(([h, l]) => {
          const actif = h === "/rh" ? chemin === "/rh" || !!chemin?.startsWith("/rh/dossier") : chemin?.startsWith(h);
          return <Link key={h} href={h} className={`rounded-t-lg px-3 py-2 text-sm font-semibold ${actif ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"}`}>{l}</Link>;
        })}
      </nav>
    </header>
  );
}

export function Message({ texte, type = "info" }: { texte: string | null; type?: "info" | "erreur" | "ok" }) {
  if (!texte) return null;
  const c = type === "erreur" ? "bg-amber-50 text-amber-800" : type === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-sky-50 text-sky-800";
  return <p className={`rounded-lg p-3 text-sm ${c}`}>{texte}</p>;
}
