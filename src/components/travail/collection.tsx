"use client";

import { useCallback, useEffect, useState } from "react";
import { appel, type ClientCourt } from "@/components/financement/ui";
import { toast } from "@/lib/toast";

// Accès commun aux collections de documents de travail par client (routes routesCollection / routesElement).
export type Reponse<T> = { cabinet: string; clients: ClientCourt[]; elements: (T & { id: string; client: string; clientId: string })[] };

export function useCollection<T>(url: string, params: Record<string, string | number | null | undefined> = {}) {
  const [d, setD] = useState<Reponse<T> | null>(null);
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
  const charger = useCallback(() => { appel<Reponse<T>>(`${url}${q ? `?${q}` : ""}`).then(setD).catch((e) => toast.error(e.message)); }, [url, q]);
  useEffect(() => { charger(); }, [charger]);
  const creer = async (data: object) => { try { const r = await appel<{ element: { id: string } }>(url, { method: "POST", body: JSON.stringify(data) }); charger(); return r.element.id; } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); return null; } };
  const maj = async (id: string, data: object, message?: string) => { try { await appel(`${url}/${id}`, { method: "PUT", body: JSON.stringify(data) }); if (message) toast.success(message); charger(); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); return false; } };
  const supprimer = async (id: string, question = "Supprimer cet élément ?") => { if (!window.confirm(question)) return; try { await appel(`${url}/${id}`, { method: "DELETE" }); charger(); } catch (e) { toast.error(e instanceof Error ? e.message : "Erreur"); } };
  return { d, charger, creer, maj, supprimer };
}

export const uid = () => Math.random().toString(36).slice(2, 10);
export const jourIso = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
