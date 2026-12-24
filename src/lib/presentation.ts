// Mode présentation : menu réduit aux écrans du scénario de démonstration,
// texte agrandi pour le projecteur. Réglage propre au navigateur.
export const CLE_PRESENTATION = "c360-mode-presentation";

export const ECRANS_PRESENTATION = [
  "/dashboard", "/clients", "/missions", "/signatures", "/billing", "/comptabilite/releves-bancaires", "/comptabilite/production", "/comptabilite/journal",
  "/scan", "/audit/controle-etats", "/audit/snip-to-source", "/audit/circularisation", "/fiscalite/assistant-source",
  "/payroll", "/conseil/previsions", "/agents", "/ebnl", "/secteur-public", "/formes-juridiques", "/settings/journal-connexions", "/academie",
];

type Entree = { header?: string; href?: string };

/** Garde les entrées du scénario, et l'en-tête d'une section seulement si elle en contient une. */
export function filtrerPresentation<T extends Entree>(entrees: T[]): T[] {
  const out: T[] = [];
  let enTete: T | null = null;
  for (const e of entrees) {
    if (e.header) { enTete = e; continue; }
    if (e.href && ECRANS_PRESENTATION.some((h) => e.href === h || e.href!.startsWith(h + "/"))) {
      if (enTete) { out.push(enTete); enTete = null; }
      out.push(e);
    }
  }
  return out;
}

export function lirePresentation(): boolean {
  try { return typeof localStorage !== "undefined" && localStorage.getItem(CLE_PRESENTATION) === "1"; } catch { return false; }
}
export function ecrirePresentation(actif: boolean) {
  try { if (actif) localStorage.setItem(CLE_PRESENTATION, "1"); else localStorage.removeItem(CLE_PRESENTATION); } catch { /* navigateur privé */ }
  if (typeof document !== "undefined") document.documentElement.classList.toggle("mode-presentation", actif);
}
