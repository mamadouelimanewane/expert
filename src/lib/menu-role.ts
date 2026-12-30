// Menu par rôle et favoris : réduit les 400 écrans à ceux qu'un collaborateur utilise vraiment.
export const SECTIONS_PAR_ROLE: Record<string, string[]> = {
  ASSISTANT: ["PILOTAGE DU CABINET", "CLIENTS & RELATION", "MISSIONS & HONORAIRES", "PRODUCTION COMPTABLE", "TPE, MOBILE MONEY & FINTECH"],
  COLLABORATOR: ["CLIENTS & RELATION", "MISSIONS & HONORAIRES", "PRODUCTION COMPTABLE", "CLÔTURE & ÉTATS FINANCIERS", "FISCALITÉ, PAIE & SOCIAL", "AUDIT & COMMISSARIAT AUX COMPTES", "CONSEIL & STRATÉGIE", "TPE, MOBILE MONEY & FINTECH", "AGENTS IA"],
  EXPERT: ["PILOTAGE DU CABINET", "CLIENTS & RELATION", "MISSIONS & HONORAIRES", "PRODUCTION COMPTABLE", "CLÔTURE & ÉTATS FINANCIERS", "FISCALITÉ, PAIE & SOCIAL", "AUDIT & COMMISSARIAT AUX COMPTES", "AGENTS IA", "CONSEIL & STRATÉGIE", "GRANDES ENTREPRISES & GROUPES"],
};

/** Sections affichées en « menu de mon rôle » ; null = toutes (administrateur ou rôle inconnu). */
export function sectionsDuRole(role: string | undefined | null): string[] | null {
  return role && SECTIONS_PAR_ROLE[role] ? SECTIONS_PAR_ROLE[role] : null;
}

const CLE_FAVORIS = "cabinet360-favoris", CLE_MODE = "cabinet360-menu-role", MAX_FAVORIS = 12;
const lire = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const ecrire = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } };

export function lireFavoris(): string[] {
  try { const v = JSON.parse(lire(CLE_FAVORIS) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX_FAVORIS) : []; } catch { return []; }
}
export function basculerFavori(favoris: string[], href: string): string[] {
  const suivant = favoris.includes(href) ? favoris.filter((h) => h !== href) : [...favoris, href].slice(-MAX_FAVORIS);
  ecrire(CLE_FAVORIS, JSON.stringify(suivant));
  return suivant;
}
export const lireModeRole = () => lire(CLE_MODE) === "1";
export const ecrireModeRole = (actif: boolean) => ecrire(CLE_MODE, actif ? "1" : "0");
