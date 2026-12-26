// Parcours guidé en cours, mémorisé pour l'onglet : la barre de guidage le retrouve d'un écran à l'autre.
const CLE = "cabinet360-parcours";
export const lireParcoursActif = (): string | null => { try { return sessionStorage.getItem(CLE); } catch { return null; } };
export const ecrireParcoursActif = (id: string | null) => { try { if (id) sessionStorage.setItem(CLE, id); else sessionStorage.removeItem(CLE); } catch { /* stockage indisponible */ } };
export const EVENEMENT_PARCOURS = "cabinet360-parcours";
export function demarrerParcours(id: string | null) { ecrireParcoursActif(id); try { window.dispatchEvent(new Event(EVENEMENT_PARCOURS)); } catch { /* hors navigateur */ } }
