// ─────────────────────────────────────────────────────────────────────────────
// Santé du portefeuille : un tableau de bord de tous les dossiers, comme le
// « Partner Hub » des meilleurs outils. Chaque dossier reçoit une note de tenue
// et la liste de ce qui bloque, pour savoir où mettre l'équipe aujourd'hui.
// ─────────────────────────────────────────────────────────────────────────────

export type Indicateurs = {
  ecrituresEnAttente: number;
  lignesAttente471: number;
  piecesAReclamer: number;
  demandesEnRetard: number;
  declarationsEnRetard: number;
  declarationsSous7Jours: number;
  joursDepuisDerniereEcriture: number | null;
  honorairesImpayes: number;
  avancementCloture: number | null;
};

export type Sante = { note: number; etat: "A_JOUR" | "A_SURVEILLER" | "EN_RETARD"; points: string[] };

export function santeDossier(i: Indicateurs): Sante {
  let note = 100;
  const points: string[] = [];
  const retirer = (n: number, texte: string) => { note -= n; points.push(texte); };
  if (i.declarationsEnRetard) retirer(Math.min(35, 20 + 5 * i.declarationsEnRetard), `${i.declarationsEnRetard} déclaration(s) en retard`);
  if (i.declarationsSous7Jours) retirer(5, `${i.declarationsSous7Jours} déclaration(s) dans les 7 jours`);
  if (i.ecrituresEnAttente) retirer(Math.min(20, 2 + Math.ceil(i.ecrituresEnAttente / 10)), `${i.ecrituresEnAttente} écriture(s) à valider`);
  if (i.lignesAttente471) retirer(Math.min(15, 3 + i.lignesAttente471), `${i.lignesAttente471} ligne(s) au compte d'attente`);
  if (i.piecesAReclamer) retirer(Math.min(10, 2 + Math.ceil(i.piecesAReclamer / 5)), `${i.piecesAReclamer} pièce(s) à réclamer`);
  if (i.demandesEnRetard) retirer(Math.min(10, 3 * i.demandesEnRetard), `${i.demandesEnRetard} demande(s) au client en retard`);
  if (i.joursDepuisDerniereEcriture !== null && i.joursDepuisDerniereEcriture > 45) retirer(15, `Aucune écriture depuis ${i.joursDepuisDerniereEcriture} jours`);
  if (i.honorairesImpayes) retirer(5, `${i.honorairesImpayes} facture(s) d'honoraires impayée(s)`);
  if (i.avancementCloture !== null && i.avancementCloture < 60) retirer(5, `Clôture du mois à ${i.avancementCloture} %`);
  note = Math.max(0, note);
  return { note, etat: note >= 80 ? "A_JOUR" : note >= 55 ? "A_SURVEILLER" : "EN_RETARD", points };
}
