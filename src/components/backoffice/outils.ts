// Petits utilitaires partagés par les onglets du back-office.
export const dt = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString("fr-FR") : "—");
export const dth = (s: string | null | undefined) => (s ? new Date(s).toLocaleString("fr-FR") : "—");
export const xof = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} XOF`;
export const taille = (o: number) => (o > 1e9 ? `${(o / 1e9).toFixed(1)} Go` : o > 1e6 ? `${(o / 1e6).toFixed(1)} Mo` : `${Math.round(o / 1e3)} ko`);

export async function appeler<T = Record<string, unknown>>(url: string, corps?: object): Promise<{ ok: boolean; d: T & { message?: string; error?: string } }> {
  const r = await fetch(url, corps ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) } : undefined);
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, d };
}
