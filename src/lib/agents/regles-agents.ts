// Règles pures des agents : droits d'usage et de configuration, connaissances pertinentes, planification des missions.

export const ROLES_CONFIGURATION = ["ADMIN", "EXPERT"];

/** Configurer (créer un agent, une mission, une connaissance, appliquer un paramétrage) : administrateurs et experts. */
export const peutConfigurerAgents = (role: string | null | undefined) => !!role && ROLES_CONFIGURATION.includes(role);

/** Lancer un agent : tout collaborateur, ou seulement administrateurs et experts selon le réglage du cabinet. */
export function peutLancerAgents(role: string | null | undefined, reglage: string | null | undefined) {
  if (!role || role === "CLIENT") return false;
  return reglage === "EXPERTS" ? peutConfigurerAgents(role) : true;
}

const mots = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((m) => m.length > 3));

export type Connaissance = { id: string; titre: string; categorie: string; contenu: string };

/**
 * Connaissances à joindre à un agent : le vocabulaire du cabinet toujours, puis les fiches dont
 * les mots recoupent le sujet, dans la limite d'un budget de caractères.
 */
export function connaissancesPertinentes(fiches: Connaissance[], sujet: string, budget = 4000): Connaissance[] {
  const ms = mots(sujet);
  const score = (f: Connaissance) => (f.categorie === "VOCABULAIRE" ? 1000 : 0) + [...mots(`${f.titre} ${f.contenu}`)].filter((m) => ms.has(m)).length + ([...mots(f.titre)].some((m) => ms.has(m)) ? 5 : 0);
  const triees = fiches.map((f) => ({ f, s: score(f) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const choisies: Connaissance[] = [];
  let taille = 0;
  for (const { f } of triees) {
    const contenu = f.contenu.slice(0, 2000);
    if (taille + contenu.length > budget) continue;
    choisies.push({ ...f, contenu });
    taille += contenu.length;
  }
  return choisies;
}

export const blocConnaissances = (fiches: Connaissance[]) =>
  fiches.length ? `\n\nConnaissances du cabinet (à respecter) :\n${fiches.map((f) => `### ${f.titre}\n${f.contenu}`).join("\n\n")}` : "";

/** Prochain passage d'une mission : lundi suivant à 7 h (UTC) pour l'hebdomadaire, le 2 du mois suivant pour la mensuelle. */
export function prochainLancement(frequence: string, apres: Date): Date {
  if (frequence === "HEBDOMADAIRE") {
    const d = new Date(Date.UTC(apres.getUTCFullYear(), apres.getUTCMonth(), apres.getUTCDate(), 7));
    const jours = (8 - d.getUTCDay()) % 7 || 7;
    d.setUTCDate(d.getUTCDate() + jours);
    return d;
  }
  return new Date(Date.UTC(apres.getUTCFullYear(), apres.getUTCMonth() + 1, 2, 7));
}
