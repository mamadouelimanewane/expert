"use client";
import { useEffect, useRef } from "react";

/** Même clé que le sélecteur de dossier de la barre du haut (src/context/ActiveDossierContext.tsx). */
const CLE = "c360_active_dossier_id";

/**
 * Dossier ouvert par défaut sur un écran : celui choisi dans la barre du haut s'il fait partie de la liste,
 * sinon le premier. Le dossier n'a ainsi à être choisi qu'une fois, en haut, pour tous les écrans.
 */
export function dossierParDefaut<T extends { id: string }>(liste: readonly T[] | null | undefined): string {
  if (!liste?.length) return "";
  let actif: string | null = null;
  try { actif = typeof window !== "undefined" ? window.localStorage.getItem(CLE) : null; } catch { actif = null; }
  return actif && liste.some((d) => d.id === actif) ? actif : liste[0].id;
}

const EVENEMENT = "c360:dossier-actif";

/**
 * Garde en phase le dossier d'un écran et celui de la barre du haut, dans les deux sens :
 * choisir un dossier dans l'écran met à jour la barre, choisir en haut met à jour l'écran.
 */
export function useDossierSynchronise<T extends string | null>(clientId: T, setClientId: (id: T) => void) {
  const precedent = useRef<T | null>(null);
  useEffect(() => {
    if (!clientId || clientId === precedent.current) return;
    precedent.current = clientId;
    try { window.localStorage.setItem(CLE, clientId); } catch { /* stockage indisponible */ }
    window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: { id: clientId, source: "ecran" } }));
  }, [clientId]);
  useEffect(() => {
    const suivre = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; source?: string }>).detail;
      if (d?.source !== "barre" || !d.id) return;
      precedent.current = d.id as T;
      setClientId(d.id as T);
    };
    window.addEventListener(EVENEMENT, suivre);
    return () => window.removeEventListener(EVENEMENT, suivre);
  }, [setClientId]);
}
