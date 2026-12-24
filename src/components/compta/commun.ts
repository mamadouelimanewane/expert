export const fmt = (n: number) => (n ? n.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : "");
export const champ = "border border-slate-300 rounded px-2 py-1 text-sm";
export type Message = { ok: boolean; texte: string } | null;

/** Appel JSON : renvoie les données, ou null après avoir signalé l'erreur. */
export async function appelApi(url: string, signaler: (m: Message) => void, init?: RequestInit) {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) signaler({ ok: false, texte: d.error ?? "Erreur." });
  return r.ok ? d : null;
}
