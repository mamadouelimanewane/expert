"use client";

import { toast } from "@/lib/toast";

/** Envoi multipart (fichier) : sans en-tête Content-Type, le navigateur pose la frontière lui-même. */
export async function envoiFormulaire<T = unknown>(url: string, form: FormData, method = "POST"): Promise<T> {
  const r = await fetch(url, { method, body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || `Erreur ${r.status}`);
  return j as T;
}

export async function copier(texte: string, message = "Texte copié.") {
  try { await navigator.clipboard.writeText(texte); toast.success(message); } catch { toast.error("Copie impossible : sélectionnez le texte à la main."); }
}

export const heureFr = (d: string | Date) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export const dateHeureFr = (d: string | Date) => `${new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })} à ${heureFr(d)}`;

export const TON_PRIORITE = { URGENTE: "rouge", HAUTE: "ambre", NORMALE: "gris" } as const;
export const LIBELLE_PRIORITE = { URGENTE: "Urgent", HAUTE: "Prioritaire", NORMALE: "Normal" } as const;
