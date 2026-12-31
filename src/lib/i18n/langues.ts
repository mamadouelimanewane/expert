import { EN_NAVIGATION } from "@/lib/i18n/en-navigation";
import { COMMUN } from "@/lib/i18n/commun";
import { EN_PAGES } from "@/lib/i18n/en-pages";

// Langues de l'interface. Le français est la langue de référence : toute chaîne non traduite s'affiche en français,
// jamais vide. La langue choisie est gardée dans un cookie (lisible côté serveur et côté navigateur).
export const LANGUES = { fr: "Français", en: "English", pt: "Português", es: "Español" } as const;
export type Langue = keyof typeof LANGUES;
export const COOKIE_LANGUE = "c360-langue";
export const estLangue = (x: unknown): x is Langue => typeof x === "string" && x in LANGUES;

const DICTIONNAIRES: Record<Exclude<Langue, "fr">, Record<string, string>> = {
  en: { ...EN_NAVIGATION, ...EN_PAGES, ...COMMUN.en },
  pt: COMMUN.pt,
  es: COMMUN.es,
};

/** Traduit un libellé français ; à défaut, le renvoie tel quel. */
export function traduire(texte: string, langue: Langue): string {
  if (langue === "fr" || !texte) return texte;
  return DICTIONNAIRES[langue][texte] ?? DICTIONNAIRES[langue][texte.trim()] ?? texte;
}

export function langueDuCookie(cookie: string | null | undefined): Langue {
  const m = /(?:^|;\s*)c360-langue=([a-z]{2})/.exec(cookie ?? "");
  return m && estLangue(m[1]) ? m[1] : "fr";
}
