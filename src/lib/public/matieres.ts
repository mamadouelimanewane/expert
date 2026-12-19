// Comptabilité des matières (directive n° 03/2012/CM/UEMOA) : fiches de stock valorisées au coût
// moyen unitaire pondéré et procès-verbal d'inventaire.

export type Mouvement = { id?: string; articleId: string; date: Date | string; sens: string; quantite: number; valeurUnitaire: number; piece?: string | null; affectation?: string | null };
const arr = (n: number) => Math.round(n * 100) / 100;
const chrono = (a: Mouvement, b: Mouvement) => new Date(a.date).getTime() - new Date(b.date).getTime();

/** Fiche de stock d'un article : soldes successifs, coût moyen pondéré, valeur. */
export function ficheStock(mouvements: Mouvement[]) {
  let quantite = 0, valeur = 0;
  const lignes = [...mouvements].sort(chrono).map((m) => {
    const cmup = quantite > 0 ? valeur / quantite : 0;
    if (m.sens === "ENTREE") { quantite += m.quantite; valeur += m.quantite * m.valeurUnitaire; }
    else { quantite -= m.quantite; valeur -= m.quantite * cmup; }
    if (Math.abs(quantite) <= 1e-9) { quantite = 0; valeur = 0; }
    return { ...m, valeurSortie: m.sens === "SORTIE" ? arr(m.quantite * cmup) : 0, soldeQuantite: arr(quantite), soldeValeur: arr(valeur), cmup: quantite > 0 ? arr(valeur / quantite) : 0 };
  });
  return { lignes, quantite: arr(quantite), valeur: arr(valeur), cmup: quantite > 0 ? arr(valeur / quantite) : 0 };
}

/** Refuse une sortie supérieure au stock disponible à la date du mouvement. */
export function controleMouvement(existants: Mouvement[], nouveau: Mouvement): string | null {
  if (!(nouveau.quantite > 0)) return "La quantité doit être positive.";
  if (nouveau.sens === "ENTREE" && !(nouveau.valeurUnitaire >= 0)) return "La valeur unitaire est requise pour une entrée.";
  if (nouveau.sens === "SORTIE") {
    const d = new Date(nouveau.date).getTime();
    const avant = existants.filter((m) => new Date(m.date).getTime() <= d);
    const stock = ficheStock(avant).quantite;
    if (nouveau.quantite > stock + 1e-9) return `Sortie impossible : stock disponible ${stock} à cette date.`;
    // Une sortie antidatée ne doit pas rendre négatif un solde ultérieur.
    const fiche = ficheStock([...existants, nouveau]);
    if (fiche.lignes.some((l) => l.soldeQuantite < -1e-9)) return "Cette sortie rendrait le stock négatif plus tard dans l'année.";
  }
  return null;
}

/** Procès-verbal d'inventaire : stock théorique contre quantités comptées. */
export function inventaire(articles: { id: string; code: string; designation: string }[], mouvements: Mouvement[], comptages: Record<string, number>) {
  const lignes = articles.map((a) => {
    const f = ficheStock(mouvements.filter((m) => m.articleId === a.id));
    const compte = comptages[a.id];
    const ecart = compte === undefined ? null : arr(compte - f.quantite);
    return { ...a, theorique: f.quantite, compte: compte ?? null, ecart, valeurEcart: ecart === null ? null : arr(ecart * f.cmup) };
  });
  return { lignes, ecarts: lignes.filter((l) => l.ecart !== null && l.ecart !== 0).length, valeurEcarts: arr(lignes.reduce((t, l) => t + (l.valeurEcart ?? 0), 0)) };
}
