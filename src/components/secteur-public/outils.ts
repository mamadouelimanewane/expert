export const f = (n: number) => Math.round(n).toLocaleString("fr-FR");
export const json = (u: string, o?: RequestInit) => fetch(u, { ...o, headers: { "Content-Type": "application/json" } }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Erreur"); return d; });
export const champ = "rounded-lg border border-border bg-background px-3 py-2 text-sm";
export const dateFr = (d: string | Date | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
export const TYPES = { ETABLISSEMENT_PUBLIC: "Établissement public", AGENCE: "Agence ou structure assimilée", SOCIETE_NATIONALE: "Société nationale", SPPM: "Société à participation publique majoritaire" } as const;
export const REGIME: Record<string, "PUBLIC" | "SYSCOHADA"> = { ETABLISSEMENT_PUBLIC: "PUBLIC", AGENCE: "PUBLIC", SOCIETE_NATIONALE: "SYSCOHADA", SPPM: "SYSCOHADA" };
