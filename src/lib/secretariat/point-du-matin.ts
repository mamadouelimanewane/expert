// Le point du matin : ce que le secrétariat doit traiter aujourd'hui, dans l'ordre d'urgence.

export type ElementPoint = { rubrique: Rubrique; titre: string; detail: string; lien: string; urgence: 0 | 1 | 2; date?: string; action?: { libelle: string; url: string } };
export type Rubrique = "COURRIER" | "APPELS" | "RENDEZ_VOUS" | "DEPOTS" | "PIECES" | "HONORAIRES" | "QUESTIONS" | "CAC";

export const LIBELLE_RUBRIQUE: Record<Rubrique, string> = {
  COURRIER: "Courrier à traiter", APPELS: "Appels à rappeler", RENDEZ_VOUS: "Rendez-vous", DEPOTS: "Dépôts à faire",
  PIECES: "Pièces attendues des clients", HONORAIRES: "Honoraires impayés", QUESTIONS: "Questions de clients sans réponse", CAC: "Échéances du commissariat aux comptes",
};

/** Trie par urgence décroissante puis par date, et regroupe par rubrique. */
export function composerPoint(elements: ElementPoint[]) {
  const tries = [...elements].sort((a, b) => b.urgence - a.urgence || (a.date ?? "9").localeCompare(b.date ?? "9"));
  const parRubrique = (Object.keys(LIBELLE_RUBRIQUE) as Rubrique[]).map((r) => ({ rubrique: r, libelle: LIBELLE_RUBRIQUE[r], elements: tries.filter((e) => e.rubrique === r) })).filter((g) => g.elements.length);
  return { urgents: tries.filter((e) => e.urgence === 2), parRubrique, total: tries.length };
}

export const joursEntre = (a: Date, b: Date) => Math.floor((Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()) - Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())) / 86_400_000);
