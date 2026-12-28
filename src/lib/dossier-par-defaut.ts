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
