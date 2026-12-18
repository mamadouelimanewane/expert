import { PARCOURS, SEUIL_REUSSITE } from "./contenu";

export type EtatApprenant = {
  leconsTerminees: string[];
  meilleursScores: Record<string, number>;
};

/** Avancement par parcours et global, et droit au certificat. */
export function bilan(e: EtatApprenant) {
  const faites = new Set(e.leconsTerminees);
  const parcours = PARCOURS.map((p) => {
    const lecons = p.lecons.filter((l) => faites.has(l.id)).length;
    const score = e.meilleursScores[p.id] ?? null;
    return { id: p.id, lecons, total: p.lecons.length, score, valide: score !== null && score >= SEUIL_REUSSITE };
  });
  const totalLecons = PARCOURS.reduce((s, p) => s + p.lecons.length, 0);
  const lecons = parcours.reduce((s, p) => s + p.lecons, 0);
  const valides = parcours.filter((p) => p.valide).length;
  return { parcours, lecons, totalLecons, valides, totalParcours: PARCOURS.length, pourcentage: Math.round(((lecons + valides) / (totalLecons + PARCOURS.length)) * 100), certifie: valides === PARCOURS.length };
}
