// Audit interne externalisé : univers d'audit noté par impact et probabilité, plan pluriannuel fondé sur les risques.

export type EntiteAudit = { id: string; processus: string; impact: number; probabilite: number; dernierAudit: number | null; commentaire: string };

export const frequenceAns = (score: number) => (score >= 15 ? 1 : score >= 8 ? 2 : 3);
export const niveauScore = (score: number) => (score >= 15 ? "ELEVE" : score >= 8 ? "MOYEN" : "FAIBLE") as "ELEVE" | "MOYEN" | "FAIBLE";

/** Plan sur trois ans : chaque entité revient selon sa fréquence, à compter de son dernier audit. */
export function planPluriannuel(univers: EntiteAudit[], debut: number, annees = 3) {
  const entites = univers.map((e) => {
    const score = Math.max(1, Math.min(5, e.impact)) * Math.max(1, Math.min(5, e.probabilite));
    const freq = frequenceAns(score);
    const premiere = e.dernierAudit ? Math.max(debut, e.dernierAudit + freq) : debut;
    const annes = [] as number[];
    for (let a = premiere; a < debut + annees; a += freq) annes.push(a);
    return { ...e, score, niveau: niveauScore(score), frequence: freq, annees: annes };
  }).sort((a, b) => b.score - a.score);
  const parAnnee = Array.from({ length: annees }, (_, i) => debut + i).map((a) => ({ annee: a, missions: entites.filter((e) => e.annees.includes(a)).map((e) => e.processus) }));
  return { entites, parAnnee };
}

export const entiteVide = (): EntiteAudit => ({ id: Math.random().toString(36).slice(2, 10), processus: "", impact: 3, probabilite: 3, dernierAudit: null, commentaire: "" });
export const UNIVERS_TYPE = ["Achats et fournisseurs", "Ventes et recouvrement", "Trésorerie et paiements", "Paie et ressources humaines", "Stocks et logistique", "Immobilisations", "Systèmes d'information", "Conformité fiscale et sociale", "Gouvernance et délégations de pouvoir", "Projets et investissements"];
