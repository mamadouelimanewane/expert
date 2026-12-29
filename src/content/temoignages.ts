// Témoignages affichés sur la page d'accueil. À remplir uniquement avec de vrais retours,
// publiés avec l'accord écrit de leur auteur (nom, fonction et cabinet tels qu'il les a validés).
// Tant que la liste est vide, la section n'apparaît pas.
export type Temoignage = { citation: string; nom: string; fonction: string; cabinet: string; ville?: string };

export const TEMOIGNAGES: Temoignage[] = [];
